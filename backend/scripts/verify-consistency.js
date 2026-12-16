/*
 * READ-ONLY database consistency checker.
 *
 *   node scripts/verify-consistency.js            (uses MONGO_URI from .env)
 *   MONGO_URI=... node scripts/verify-consistency.js
 *   node scripts/verify-consistency.js --event <eventId>   (limit to one event)
 *
 * It only runs find/aggregate/index-listing operations and never writes.
 * Exit code: 0 = no inconsistencies, 1 = inconsistencies found, 2 = error.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");

const args = process.argv.slice(2);
const eventArgIndex = args.indexOf("--event");
const onlyEvent = eventArgIndex !== -1 ? args[eventArgIndex + 1] : null;

const problems = [];
const notes = [];
const problem = (msg) => problems.push(msg);

async function main() {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");

    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
    const db = mongoose.connection.db;
    console.log(`Database: ${mongoose.connection.name} (read-only check)\n`);

    const oid = (v) => new mongoose.Types.ObjectId(v);
    const eventFilter = onlyEvent ? { _id: oid(onlyEvent) } : {};
    // Match the reference stored either as an ObjectId (correct) or as a
    // String (the kind of mistake that makes bookings return 404), so a
    // mistyped reference is reported instead of silently skipped.
    const typeFilter = onlyEvent ? { event: { $in: [oid(onlyEvent), onlyEvent] } } : {};

    const events = await db.collection("events").find(eventFilter).toArray();
    const ticketTypes = await db.collection("tickettypes").find(typeFilter).toArray();
    const tickets = await db.collection("tickets").find(typeFilter).toArray();
    const bookings = await db.collection("bookings").find(typeFilter).toArray();

    const eventById = new Map(events.map(e => [String(e._id), e]));

    // ---- BSON field types (a String-typed reference never matches queries)
    for (const tt of ticketTypes) {
        if (!(tt.event instanceof mongoose.Types.ObjectId)) {
            problem(`TicketType ${tt._id}: field "event" is not an ObjectId (it is ${typeof tt.event}: ${String(tt.event)})`);
        }
        for (const f of ["totalQuantity", "availableQuantity", "soldQuantity"]) {
            if (typeof tt[f] !== "number") problem(`TicketType ${tt._id}: "${f}" is not a number (${typeof tt[f]})`);
        }
    }
    for (const t of tickets) {
        for (const f of ["event", "booking", "attendee", "ticketType"]) {
            if (!(t[f] instanceof mongoose.Types.ObjectId)) problem(`Ticket ${t._id}: "${f}" is not an ObjectId`);
        }
    }
    for (const b of bookings) {
        for (const f of ["event", "attendee"]) {
            if (!(b[f] instanceof mongoose.Types.ObjectId)) problem(`Booking ${b._id}: "${f}" is not an ObjectId`);
        }
    }

    // ---- Ticket type inventory
    const ticketsByType = new Map();
    for (const t of tickets) {
        const key = String(t.ticketType);
        const entry = ticketsByType.get(key) || { valid: 0, used: 0, cancelled: 0 };
        entry[t.status] = (entry[t.status] || 0) + 1;
        ticketsByType.set(key, entry);
    }

    const totalByEvent = new Map();
    for (const tt of ticketTypes) {
        const ev = eventById.get(String(tt.event));
        const label = `TicketType ${tt._id} ("${tt.name}", event ${tt.event})`;

        if (!ev && !onlyEvent) problem(`${label}: its event does not exist (orphan)`);

        totalByEvent.set(String(tt.event), (totalByEvent.get(String(tt.event)) || 0) + tt.totalQuantity);

        if (tt.availableQuantity < 0) problem(`${label}: availableQuantity is negative (${tt.availableQuantity})`);
        if (tt.soldQuantity < 0) problem(`${label}: soldQuantity is negative (${tt.soldQuantity})`);
        if (tt.availableQuantity + tt.soldQuantity !== tt.totalQuantity) {
            problem(`${label}: available(${tt.availableQuantity}) + sold(${tt.soldQuantity}) != total(${tt.totalQuantity})`);
        }

        const counts = ticketsByType.get(String(tt._id)) || { valid: 0, used: 0, cancelled: 0 };
        const live = counts.valid + counts.used;
        if (ev && ev.status === "cancelled") {
            // Cancelling an event keeps inventory untouched on purpose
            notes.push(`${label}: event is cancelled; sold=${tt.soldQuantity}, live tickets=${live} (not compared)`);
        } else if (tt.soldQuantity !== live) {
            problem(`${label}: soldQuantity(${tt.soldQuantity}) != valid+used tickets(${live})`);
        }
    }

    // ---- Event allocation
    for (const ev of events) {
        const label = `Event ${ev._id} ("${ev.title}")`;
        const allocated = ev.allocatedTicketQuantity ?? 0;
        const sum = totalByEvent.get(String(ev._id)) || 0;
        if (allocated > ev.capacity) problem(`${label}: allocatedTicketQuantity(${allocated}) > capacity(${ev.capacity})`);
        if (allocated !== sum) problem(`${label}: allocatedTicketQuantity(${allocated}) != sum of ticket type totals(${sum})`);
    }

    // ---- Booking <-> ticket consistency
    const bookingById = new Map(bookings.map(b => [String(b._id), b]));
    const ticketsByBooking = new Map();
    for (const t of tickets) {
        const key = String(t.booking);
        const entry = ticketsByBooking.get(key) || { valid: 0, used: 0, cancelled: 0 };
        entry[t.status] = (entry[t.status] || 0) + 1;
        ticketsByBooking.set(key, entry);
        if (!bookingById.has(key)) problem(`Ticket ${t._id}: its booking ${t.booking} does not exist (orphan)`);
    }

    for (const b of bookings) {
        const label = `Booking ${b._id}`;
        const c = ticketsByBooking.get(String(b._id)) || { valid: 0, used: 0, cancelled: 0 };
        const expected = b.items.reduce((sum, i) => sum + i.quantity, 0);
        const total = c.valid + c.used + c.cancelled;

        if (total !== expected) problem(`${label}: has ${total} tickets but its items total ${expected}`);
        if (b.status === "confirmed" && c.cancelled > 0) problem(`${label}: confirmed but has ${c.cancelled} cancelled ticket(s)`);
        if (b.status === "cancelled" && c.valid > 0) problem(`${label}: cancelled but has ${c.valid} valid ticket(s)`);
        if (b.status === "cancelled" && b.checkoutStatus !== "refunded") problem(`${label}: cancelled but checkoutStatus is "${b.checkoutStatus}"`);
        if (b.status === "confirmed" && b.checkoutStatus !== "simulated_paid") problem(`${label}: confirmed but checkoutStatus is "${b.checkoutStatus}"`);
    }

    // ---- Indexes and duplicates (needed before creating any unique index)
    const expectUnique = {
        users: { email: 1 },
        reviews: { event: 1, attendee: 1 },
        tickettypes: { event: 1, name: 1 },
        tickets: { qrCodeToken: 1 },
        flags: { reporter: 1, reportedUser: 1, event: 1, reason: 1 }
    };
    console.log("Indexes:");
    for (const [col, key] of Object.entries(expectUnique)) {
        let indexes = [];
        try { indexes = await db.collection(col).indexes(); } catch { /* collection missing */ }
        const found = indexes.find(i => i.unique && JSON.stringify(i.key) === JSON.stringify(key));
        const dups = await db.collection(col).aggregate([
            { $group: { _id: Object.fromEntries(Object.keys(key).map(k => [k, `$${k}`])), n: { $sum: 1 } } },
            { $match: { n: { $gt: 1 } } },
            { $limit: 5 }
        ]).toArray();
        console.log(`  ${col}: unique index on ${JSON.stringify(key)} -> ${found ? "present" : "MISSING"}; duplicate groups: ${dups.length}`);
        if (dups.length) problem(`${col}: ${dups.length}+ duplicate group(s) on ${JSON.stringify(key)}`);
        if (!found && col !== "flags") problem(`${col}: expected unique index on ${JSON.stringify(key)} is missing`);
        if (!found && col === "flags") notes.push("flags: unique index missing (awaiting approval, see scripts/create-flag-unique-index.js)");
    }

    console.log(`\nChecked: ${events.length} events, ${ticketTypes.length} ticket types, ${bookings.length} bookings, ${tickets.length} tickets`);
    if (notes.length) { console.log("\nNotes:"); notes.forEach(n => console.log("  - " + n)); }
    if (problems.length) {
        console.log(`\nFAIL: ${problems.length} inconsistenc${problems.length === 1 ? "y" : "ies"} found:`);
        problems.forEach(p => console.log("  - " + p));
        process.exitCode = 1;
    } else {
        console.log("\nPASS: no inconsistencies found.");
    }
    await mongoose.disconnect();
}

main().catch(e => { console.error("ERROR:", e.message); process.exit(2); });
