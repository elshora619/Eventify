const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, organizer, other, attendees;

before(async () => {
    server = await h.startServer({ port: 5613 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    organizer = await h.register(api, "organizer", "org");
    other = await h.register(api, "organizer", "org2");
    attendees = await h.registerMany(api, 30);
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

const book = (user, eventId, ticketType, quantity = 1) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items: [{ ticketType, quantity }] } });
const cancel = (user, bookingId) => api("PATCH", `/api/bookings/${bookingId}/cancel`, { token: user.token });
const myTickets = async (user) => (await api("GET", "/api/tickets/my-tickets", { token: user.token })).data.tickets;
const checkIn = (qrCodeToken) => api("POST", "/api/tickets/check-in", { token: organizer.token, body: { qrCodeToken } });

async function fixture(quantity, { daysAhead = 30 } = {}) {
    const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 500, daysAhead });
    const tt = await h.createTicketType(api, organizer, eventId, { quantity });
    return { eventId, ticketTypeId: tt.data.ticketType._id };
}
const setEventDate = (eventId, date) =>
    db.collection("events").updateOne({ _id: h.oid(eventId) }, { $set: { date } });

test("cancel restores inventory exactly once and refunds the simulated payment", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const b = await book(attendees[0], eventId, ticketTypeId, 2);
    assert.equal(b.status, 201);
    const res = await cancel(attendees[0], b.data.booking._id);
    assert.equal(res.status, 200);
    assert.equal(res.data.booking.status, "cancelled");
    assert.equal(res.data.booking.checkoutStatus, "refunded");
    let inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold, inv.ticketsCancelled, inv.ticketsValid], [5, 0, 2, 0]);
    // repeat
    const again = await cancel(attendees[0], b.data.booking._id);
    assert.equal(again.status, 400);
    inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold], [5, 0]);
});

test("simultaneous duplicate cancellations restore inventory only once (10 parallel x 3 rounds)", async () => {
    for (let round = 0; round < 3; round++) {
        const { eventId, ticketTypeId } = await fixture(10);
        const b = await book(attendees[0], eventId, ticketTypeId, 3);
        // somebody else's booking keeps part of the inventory sold
        await book(attendees[1], eventId, ticketTypeId, 2);
        const results = await Promise.all(Array.from({ length: 10 }, () => cancel(attendees[0], b.data.booking._id)));
        const counts = h.countBy(results);
        console.log(`  round ${round}: statuses`, JSON.stringify(counts));
        assert.equal(results.filter(r => r.status === 200).length, 1);
        assert.equal(results.filter(r => r.status >= 500).length, 0);
        const inv = await h.inventory(db, ticketTypeId);
        assert.deepEqual([inv.total, inv.available, inv.sold, inv.ticketsValid, inv.ticketsCancelled], [10, 8, 2, 2, 3]);
    }
});

test("cancellation is refused inside the 24 hour cutoff, allowed just outside it", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const b1 = await book(attendees[0], eventId, ticketTypeId);
    const b2 = await book(attendees[1], eventId, ticketTypeId);
    await setEventDate(eventId, new Date(Date.now() + 23 * 3600 * 1000));
    let res = await cancel(attendees[0], b1.data.booking._id);
    assert.equal(res.status, 400);
    assert.match(res.data.message, /24 hours/);
    await setEventDate(eventId, new Date(Date.now() - 3600 * 1000));
    res = await cancel(attendees[0], b1.data.booking._id);
    assert.equal(res.status, 400, "past event");
    let inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold, inv.ticketsValid], [3, 2, 2], "nothing changed");
    await setEventDate(eventId, new Date(Date.now() + 25 * 3600 * 1000));
    res = await cancel(attendees[1], b2.data.booking._id);
    assert.equal(res.status, 200);
});

test("a booking with a checked-in ticket cannot be cancelled", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const b = await book(attendees[0], eventId, ticketTypeId, 2);
    const tickets = await myTickets(attendees[0]);
    const mine = tickets.filter(t => t.booking._id === b.data.booking._id);
    assert.equal((await checkIn(mine[0].qrCodeToken)).status, 200);
    const res = await cancel(attendees[0], b.data.booking._id);
    assert.equal(res.status, 400);
    assert.match(res.data.message, /checked in/);
    const inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold, inv.ticketsUsed, inv.ticketsValid], [3, 2, 1, 1]);
});

test("attendees cannot see or cancel another attendee's booking", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const b = await book(attendees[0], eventId, ticketTypeId);
    assert.equal((await cancel(attendees[1], b.data.booking._id)).status, 404);
    assert.equal((await api("GET", `/api/bookings/${b.data.booking._id}`, { token: attendees[1].token })).status, 404);
    assert.equal((await cancel(attendees[1], "not-an-id")).status, 400);
    const inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold], [4, 1]);
});

test("concurrent booking and cancellation of the last ticket keep the counters consistent (10 rounds)", async () => {
    for (let round = 0; round < 10; round++) {
        const { eventId, ticketTypeId } = await fixture(1);
        const held = await book(attendees[0], eventId, ticketTypeId);
        assert.equal(held.status, 201);
        const results = await Promise.all([
            cancel(attendees[0], held.data.booking._id),
            book(attendees[1], eventId, ticketTypeId),
            book(attendees[2], eventId, ticketTypeId)
        ]);
        const inv = await h.inventory(db, ticketTypeId);
        assert.ok(results.every(r => r.status < 500), JSON.stringify(results.map(r => r.status)));
        assert.equal(inv.available + inv.sold, inv.total);
        assert.ok(inv.available >= 0 && inv.sold >= 0);
        assert.equal(inv.sold, inv.ticketsValid, "sold equals live tickets");
        assert.ok(inv.sold <= 1);
        // the cancel must always win eventually; at most one of the two newcomers can then succeed
        assert.equal(results[0].status, 200);
        assert.ok(results.slice(1).filter(r => r.status === 201).length <= 1);
    }
});

test("check-in: only valid tickets, exactly once even when 20 requests race", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const b = await book(attendees[0], eventId, ticketTypeId, 2);
    const mine = (await myTickets(attendees[0])).filter(t => t.booking._id === b.data.booking._id);
    const results = await Promise.all(Array.from({ length: 20 }, () => checkIn(mine[0].qrCodeToken)));
    assert.equal(results.filter(r => r.status === 200).length, 1);
    assert.equal(results.filter(r => r.status === 400).length, 19);
    const doc = await db.collection("tickets").findOne({ _id: h.oid(mine[0]._id) });
    assert.equal(doc.status, "used");
    assert.ok(doc.checkedInAt instanceof Date);
    // used ticket: no QR in my-tickets any more
    const after = (await myTickets(attendees[0])).find(t => t._id === mine[0]._id);
    assert.equal(after.qrCodeToken, null);
    // other organizer cannot check in my tickets; unknown token 404
    assert.equal((await api("POST", "/api/tickets/check-in", { token: other.token, body: { qrCodeToken: mine[1].qrCodeToken } })).status, 403);
    assert.equal((await checkIn("0".repeat(64))).status, 404);
    // cancelled ticket cannot be checked in
    await cancel(attendees[0], b.data.booking._id).then(r => assert.equal(r.status, 400)); // has a used ticket
    const b2 = await book(attendees[1], eventId, ticketTypeId);
    const t2 = (await myTickets(attendees[1])).find(t => t.booking._id === b2.data.booking._id);
    await cancel(attendees[1], b2.data.booking._id);
    assert.equal((await checkIn(t2.qrCodeToken)).status, 400);
});

test("cancelling an event cancels bookings and valid tickets, keeps used tickets, restores no inventory", async () => {
    const { eventId, ticketTypeId } = await fixture(10);
    const b1 = await book(attendees[0], eventId, ticketTypeId, 2);
    const b2 = await book(attendees[1], eventId, ticketTypeId, 1);
    const t1 = (await myTickets(attendees[0])).filter(t => t.booking._id === b1.data.booking._id);
    const t2 = (await myTickets(attendees[1])).find(t => t.booking._id === b2.data.booking._id);
    assert.equal((await checkIn(t1[0].qrCodeToken)).status, 200);
    const before = await h.inventory(db, ticketTypeId);

    assert.equal((await api("PATCH", `/api/events/${eventId}/cancel`, { token: other.token })).status, 403);
    assert.equal((await api("PATCH", `/api/events/${eventId}/cancel`, { token: attendees[0].token })).status, 403);
    assert.equal((await db.collection("events").findOne({ _id: h.oid(eventId) })).status, "published");

    const res = await api("PATCH", `/api/events/${eventId}/cancel`, { token: organizer.token });
    assert.equal(res.status, 200);
    assert.equal(res.data.event.status, "cancelled");

    const inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.ticketsUsed, inv.ticketsCancelled, inv.ticketsValid], [1, 2, 0]);
    assert.deepEqual([inv.available, inv.sold], [before.available, before.sold], "inventory not restored");
    const bookings = await db.collection("bookings").find({ event: h.oid(eventId) }).toArray();
    assert.ok(bookings.every(b => b.status === "cancelled" && b.checkoutStatus === "refunded"));
    // cancelled / used tickets cannot be checked in
    assert.equal((await checkIn(t2.qrCodeToken)).status, 400);
    assert.equal((await checkIn(t1[0].qrCodeToken)).status, 400);
    assert.equal((await checkIn(t1[1].qrCodeToken)).status, 400);
    // cannot cancel again, cannot book, cannot cancel the (already cancelled) booking
    assert.equal((await api("PATCH", `/api/events/${eventId}/cancel`, { token: organizer.token })).status, 400);
    assert.equal((await book(attendees[2], eventId, ticketTypeId)).status, 404);
    assert.equal((await cancel(attendees[1], b2.data.booking._id)).status, 400);
    const inv2 = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv2.available, inv2.sold], [before.available, before.sold]);
    assert.equal((await api("PATCH", "/api/events/zzz/cancel", { token: organizer.token })).status, 400);
});

test("event cancellation racing with 25 bookings never leaves a confirmed booking or valid ticket (8 rounds)", async () => {
    for (let round = 0; round < 8; round++) {
        const { eventId, ticketTypeId } = await fixture(100);
        await book(attendees[29], eventId, ticketTypeId);
        const [cancelRes, ...bookRes] = await Promise.all([
            api("PATCH", `/api/events/${eventId}/cancel`, { token: organizer.token }),
            ...attendees.slice(0, 25).map(a => book(a, eventId, ticketTypeId))
        ]);
        assert.equal(cancelRes.status, 200);
        assert.ok(bookRes.every(r => r.status < 500), JSON.stringify(h.countBy(bookRes)));
        const inv = await h.inventory(db, ticketTypeId);
        console.log(`  round ${round}: bookings ok=${bookRes.filter(r => r.status === 201).length}`, JSON.stringify(h.countBy(bookRes)));
        assert.equal(inv.bookingsConfirmed, 0, "no confirmed booking survives");
        assert.equal(inv.ticketsValid, 0, "no valid ticket survives");
        assert.equal(inv.ticketsTotal, inv.ticketsCancelled);
    }
});
