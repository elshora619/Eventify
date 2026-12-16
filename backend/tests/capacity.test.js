const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, organizer, other;

before(async () => {
    server = await h.startServer({ port: 5612 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    organizer = await h.register(api, "organizer", "org");
    other = await h.register(api, "organizer", "org2");
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

const getEvent = (id) => db.collection("events").findOne({ _id: h.oid(id) });
const typeCount = (id) => db.collection("tickettypes").countDocuments({ event: h.oid(id) });

test("concurrent ticket-type allocations never exceed capacity (30 + 20 vs 40 left; 3 rounds)", async () => {
    for (let round = 0; round < 3; round++) {
        const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 100 });
        assert.equal((await h.createTicketType(api, organizer, eventId, { quantity: 60 })).status, 201);
        const results = await Promise.all([
            h.createTicketType(api, organizer, eventId, { quantity: 30 }),
            h.createTicketType(api, organizer, eventId, { quantity: 20 }),
            h.createTicketType(api, organizer, eventId, { quantity: 25 })
        ]);
        const ev = await getEvent(eventId);
        const created = results.filter(r => r.status === 201);
        const sum = created.reduce((s, r) => s + r.data.ticketType.totalQuantity, 60);
        console.log(`  round ${round}: statuses`, JSON.stringify(h.countBy(results)), "allocated", ev.allocatedTicketQuantity);
        assert.ok(ev.allocatedTicketQuantity <= ev.capacity);
        assert.equal(ev.allocatedTicketQuantity, sum);
        assert.equal(await typeCount(eventId), 1 + created.length, "rejected allocations created no documents");
        assert.equal(results.filter(r => r.status >= 500).length, 0);
    }
});

test("another organizer cannot allocate tickets on my event (403) and counters are untouched", async () => {
    const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 50 });
    const res = await h.createTicketType(api, other, eventId, { quantity: 10 });
    assert.equal(res.status, 403);
    const ev = await getEvent(eventId);
    assert.equal(ev.allocatedTicketQuantity, 0);
    assert.equal(await typeCount(eventId), 0);
});

test("capacity cannot be reduced below the allocated tickets", async () => {
    const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 100 });
    await h.createTicketType(api, organizer, eventId, { quantity: 60 });
    let res = await api("PUT", `/api/events/${eventId}`, { token: organizer.token, body: { capacity: 59 } });
    assert.equal(res.status, 400);
    assert.match(res.data.message, /Capacity cannot be lower/);
    assert.equal((await getEvent(eventId)).capacity, 100, "failed update changed nothing");
    res = await api("PUT", `/api/events/${eventId}`, { token: organizer.token, body: { capacity: 60 } });
    assert.equal(res.status, 200);
    res = await api("PUT", `/api/events/${eventId}`, { token: organizer.token, body: { capacity: 200, title: "Renamed Event" } });
    assert.equal(res.status, 200);
    assert.equal(res.data.event.title, "Renamed Event");
    for (const bad of [0, -5, 1.5, "100", null]) {
        res = await api("PUT", `/api/events/${eventId}`, { token: organizer.token, body: { capacity: bad } });
        assert.equal(res.status, 400, `capacity ${JSON.stringify(bad)} must be rejected`);
    }
    res = await api("PUT", `/api/events/${eventId}`, { token: other.token, body: { capacity: 500 } });
    assert.equal(res.status, 403);
    res = await api("PUT", `/api/events/${eventId}`, { token: organizer.token });
    assert.equal(res.status, 200, "empty body with nothing to change is harmless");
});

test("capacity update racing with ticket-type allocation keeps allocated <= capacity (40 rounds)", async () => {
    let capWins = 0, allocWins = 0;
    for (let round = 0; round < 40; round++) {
        const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 100 });
        await h.createTicketType(api, organizer, eventId, { quantity: 60 });
        // cap -> 70 (needs allocated <= 70) vs allocate 20 more (60 + 20 = 80 <= 100): they cannot both win
        // jitter the start times so both orders (and real overlaps) occur
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const putDelay = round % 2 ? Math.floor(Math.random() * 25) : 0;
        const postDelay = round % 2 ? 0 : Math.floor(Math.random() * 25);
        const [put, post] = await Promise.all([
            wait(putDelay).then(() => api("PUT", `/api/events/${eventId}`, { token: organizer.token, body: { capacity: 70 } })),
            wait(postDelay).then(() => h.createTicketType(api, organizer, eventId, { quantity: 20 }))
        ]);
        const ev = await getEvent(eventId);
        assert.ok(ev.allocatedTicketQuantity <= ev.capacity, `round ${round}: ${ev.allocatedTicketQuantity} > ${ev.capacity}`);
        assert.ok(put.status < 500 && post.status < 500, "no 5xx");
        assert.equal(await typeCount(eventId), post.status === 201 ? 2 : 1);
        assert.equal(ev.allocatedTicketQuantity, post.status === 201 ? 80 : 60);
        assert.equal(ev.capacity, put.status === 200 ? 70 : 100);
        assert.ok(!(put.status === 200 && post.status === 201), `round ${round}: both succeeded`);
        if (put.status === 200) capWins++; else allocWins++;
    }
    console.log(`  capacity update won ${capWins}x, allocation won ${allocWins}x`);
});
