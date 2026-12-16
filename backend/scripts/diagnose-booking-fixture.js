/*
 * READ-ONLY diagnostic for the "Ticket type not found for this event" 404.
 *
 *   EVENT_ID=<id> TICKET_TYPE_ID=<id> node scripts/diagnose-booking-fixture.js
 *
 * It repeats the exact lookups createBooking performs and shows where they
 * stop matching (wrong collection, String-typed reference, other event...).
 * It never writes to the database.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");

const { EVENT_ID, TICKET_TYPE_ID } = process.env;

async function main() {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
    if (!EVENT_ID || !TICKET_TYPE_ID) throw new Error("Set EVENT_ID and TICKET_TYPE_ID");
    for (const [n, v] of [["EVENT_ID", EVENT_ID], ["TICKET_TYPE_ID", TICKET_TYPE_ID]]) {
        if (!/^[0-9a-fA-F]{24}$/.test(v)) throw new Error(`${n} is not a 24-character hex ObjectId (check for spaces/quotes)`);
    }

    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
    const db = mongoose.connection.db;
    const E = new mongoose.Types.ObjectId(EVENT_ID);
    const T = new mongoose.Types.ObjectId(TICKET_TYPE_ID);

    console.log(`Database the API would use: ${mongoose.connection.name}`);
    const cols = (await db.listCollections().toArray()).map(c => c.name);
    console.log(`Collections: ${cols.join(", ")}`);
    console.log(`Model collection names: events -> "events", ticket types -> "tickettypes"`);
    const lookalike = cols.filter(c => /ticket/i.test(c) && c !== "tickettypes" && c !== "tickets");
    if (lookalike.length) console.log(`WARNING: look-alike collection(s) exist: ${lookalike.join(", ")}`);

    const ev = await db.collection("events").findOne({ _id: E });
    console.log(`\n1. Event found by _id: ${ev ? "YES" : "NO"}`);
    if (ev) console.log(`   status=${ev.status} date=${ev.date?.toISOString?.()} (bookable: ${ev.status === "published" && ev.date > new Date()})`);

    const byId = await db.collection("tickettypes").findOne({ _id: T });
    console.log(`2. Ticket type found by _id alone: ${byId ? "YES" : "NO"}`);
    if (byId) {
        const t = (v) => v === null ? "null" : v instanceof mongoose.Types.ObjectId ? "ObjectId" : typeof v;
        console.log(`   event field: BSON type=${t(byId.event)} value=${String(byId.event)}`);
        console.log(`   matches EVENT_ID textually: ${String(byId.event) === EVENT_ID}`);
        console.log(`   quantities: total=${byId.totalQuantity} (${t(byId.totalQuantity)}) available=${byId.availableQuantity} sold=${byId.soldQuantity}`);
    }

    const exact = await db.collection("tickettypes").findOne({ _id: T, event: E });
    console.log(`3. Exact createBooking lookup {_id, event} (both ObjectId): ${exact ? "MATCH" : "NO MATCH"}`);

    console.log("\nVerdict:");
    if (!ev) console.log(" - EVENT_ID does not exist in this database.");
    else if (!byId) console.log(" - TICKET_TYPE_ID does not exist in collection 'tickettypes' of this database (wrong id, collection or database).");
    else if (!exact && !(byId.event instanceof mongoose.Types.ObjectId)) console.log(" - The ticket type's 'event' is stored as a String, not an ObjectId, so the query can never match. Re-save it as an ObjectId.");
    else if (!exact) console.log(" - The ticket type belongs to a different event than EVENT_ID.");
    else console.log(" - Fixture is correct; the booking lookup will find the ticket type.");
    await mongoose.disconnect();
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
