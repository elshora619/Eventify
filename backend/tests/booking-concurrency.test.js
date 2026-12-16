const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, organizer, attendees;

before(async () => {
    server = await h.startServer({ port: 5611 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    organizer = await h.register(api, "organizer", "org");
    attendees = await h.registerMany(api, 100);
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

const book = (user, eventId, ticketType, quantity = 1) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items: [{ ticketType, quantity }] } });

async function fixture(quantity, capacity = 1000) {
    const eventId = await h.createPublishedEvent(api, db, organizer, { capacity });
    const tt = await h.createTicketType(api, organizer, eventId, { quantity });
    assert.equal(tt.status, 201);
    return { eventId, ticketTypeId: tt.data.ticketType._id };
}

test("root cause demo: a String-typed event reference makes the lookup 404; an ObjectId works", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    // Simulate the Atlas edit: the reference is stored as a plain string
    await db.collection("tickettypes").updateOne({ _id: h.oid(ticketTypeId) }, { $set: { event: eventId } });
    let res = await book(attendees[0], eventId, ticketTypeId);
    assert.equal(res.status, 404);
    assert.equal(res.data.message, "Ticket type not found for this event");
    // Same data with a correctly typed ObjectId reference
    await db.collection("tickettypes").updateOne({ _id: h.oid(ticketTypeId) }, { $set: { event: h.oid(eventId) } });
    res = await book(attendees[0], eventId, ticketTypeId);
    assert.equal(res.status, 201);
});

test("100 attendees compete for exactly 1 ticket (repeated on 3 fresh fixtures)", async () => {
    for (let round = 1; round <= 3; round++) {
        const { eventId, ticketTypeId } = await fixture(1);
        const results = await Promise.all(attendees.map(a => book(a, eventId, ticketTypeId)));
        const counts = h.countBy(results);
        const ok = results.filter(r => r.status === 201);
        const fivexx = results.filter(r => r.status >= 500);
        const inv = await h.inventory(db, ticketTypeId);
        console.log(`  round ${round}: statuses`, JSON.stringify(counts), "inventory", JSON.stringify(inv));

        assert.equal(ok.length, 1, "exactly one successful booking");
        assert.equal(results.length - ok.length, 99, "99 rejected");
        assert.equal(fivexx.length, 0, "no 5xx responses");
        assert.deepEqual(
            { total: inv.total, available: inv.available, sold: inv.sold, tickets: inv.ticketsTotal, valid: inv.ticketsValid, bookings: inv.bookingsTotal },
            { total: 1, available: 0, sold: 1, tickets: 1, valid: 1, bookings: 1 }
        );
        assert.equal(inv.available + inv.sold, inv.total);
    }
});

test("limited inventory: 10 tickets, 60 buyers x 1 ticket", async () => {
    const { eventId, ticketTypeId } = await fixture(10);
    const results = await Promise.all(attendees.slice(0, 60).map(a => book(a, eventId, ticketTypeId)));
    const inv = await h.inventory(db, ticketTypeId);
    console.log("  statuses", JSON.stringify(h.countBy(results)), "inventory", JSON.stringify(inv));
    assert.equal(results.filter(r => r.status === 201).length, 10);
    assert.equal(results.filter(r => r.status >= 500).length, 0);
    assert.deepEqual([inv.available, inv.sold, inv.ticketsValid, inv.bookingsConfirmed, inv.bookingsTotal], [0, 10, 10, 10, 10]);
});

test("limited inventory: mixed quantities (10 tickets, 40 buyers x 2 tickets, 20 buyers x 3)", async () => {
    const { eventId, ticketTypeId } = await fixture(10);
    const reqs = [
        ...attendees.slice(0, 40).map(a => ({ a, q: 2 })),
        ...attendees.slice(40, 60).map(a => ({ a, q: 3 }))
    ];
    const results = await Promise.all(reqs.map(r => book(r.a, eventId, ticketTypeId, r.q)));
    const soldByResponses = results.reduce((s, r, i) => s + (r.status === 201 ? reqs[i].q : 0), 0);
    const inv = await h.inventory(db, ticketTypeId);
    console.log("  statuses", JSON.stringify(h.countBy(results)), "sold by responses", soldByResponses, "inventory", JSON.stringify(inv));
    assert.equal(results.filter(r => r.status >= 500).length, 0);
    assert.equal(inv.sold, soldByResponses);
    assert.equal(inv.ticketsValid, soldByResponses);
    assert.ok(inv.sold <= 10 && inv.available >= 0);
    assert.equal(inv.available + inv.sold, inv.total);
});

test("duplicate ticket types inside one booking are consolidated", async () => {
    const { eventId, ticketTypeId } = await fixture(10);
    const res = await api("POST", "/api/bookings", {
        token: attendees[0].token,
        body: { eventId, items: [{ ticketType: ticketTypeId, quantity: 2 }, { ticketType: ticketTypeId, quantity: 3 }] }
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.booking.items.length, 1);
    assert.equal(res.data.booking.items[0].quantity, 5);
    const inv = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv.available, inv.sold, inv.ticketsValid], [5, 5, 5]);
    // asking for more than what is left must not create anything
    const over = await api("POST", "/api/bookings", {
        token: attendees[1].token,
        body: { eventId, items: [{ ticketType: ticketTypeId, quantity: 3 }, { ticketType: ticketTypeId, quantity: 3 }] }
    });
    assert.equal(over.status, 400);
    const inv2 = await h.inventory(db, ticketTypeId);
    assert.deepEqual([inv2.available, inv2.sold, inv2.ticketsTotal, inv2.bookingsTotal], [5, 5, 5, 1]);
});

test("a failing second item rolls back the whole booking (no booking, no tickets, inventory untouched)", async () => {
    const { eventId, ticketTypeId } = await fixture(5);
    const second = await h.createTicketType(api, organizer, eventId, { quantity: 1 });
    const res = await api("POST", "/api/bookings", {
        token: attendees[0].token,
        body: { eventId, items: [{ ticketType: ticketTypeId, quantity: 2 }, { ticketType: second.data.ticketType._id, quantity: 2 }] }
    });
    assert.equal(res.status, 400);
    const a = await h.inventory(db, ticketTypeId);
    const b = await h.inventory(db, second.data.ticketType._id);
    assert.deepEqual([a.available, a.sold, a.ticketsTotal, a.bookingsTotal], [5, 0, 0, 0]);
    assert.deepEqual([b.available, b.sold, b.ticketsTotal], [1, 0, 0]);
});
