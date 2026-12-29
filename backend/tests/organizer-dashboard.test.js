const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, orgA, orgB, orgEmpty, att, E = {};
const DASH = "/api/organizer/dashboard";

const book = (user, eventId, items) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items } });
const myTickets = async (user) => (await api("GET", "/api/tickets/my-tickets", { token: user.token })).data.tickets;
async function checkInOne(user, bookingId) {
    const t = (await myTickets(user)).find(x => x.booking._id === bookingId && x.status === "valid");
    const r = await api("POST", "/api/tickets/check-in", { token: orgA.token, body: { qrCodeToken: t.qrCodeToken } });
    assert.equal(r.status, 200);
}
const tt = async (org, eventId, name, price, quantity) => {
    const r = await h.createTicketType(api, org, eventId, { name, price, quantity });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.ticketType._id;
};
const entry = (res, id) => res.data.events.find(e => e._id === id);

before(async () => {
    server = await h.startServer({ port: 5620 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    orgA = await h.register(api, "organizer", "dashA");
    orgB = await h.register(api, "organizer", "dashB");
    orgEmpty = await h.register(api, "organizer", "dashEmpty");
    att = await h.registerMany(api, 6);

    // E1: published, upcoming, two ticket types, mixed booking outcomes
    E.e1 = await h.createPublishedEvent(api, db, orgA, { capacity: 100 });
    const a1 = await tt(orgA, E.e1, "A", 100, 10);
    const b1 = await tt(orgA, E.e1, "B", 50.5, 5);
    const bk1 = (await book(att[0], E.e1, [{ ticketType: a1, quantity: 2 }, { ticketType: b1, quantity: 1 }])).data.booking;
    await book(att[1], E.e1, [{ ticketType: a1, quantity: 3 }]);
    const cancelled = (await book(att[2], E.e1, [{ ticketType: a1, quantity: 1 }])).data.booking;
    assert.equal((await api("PATCH", `/api/bookings/${cancelled._id}/cancel`, { token: att[2].token })).status, 200);
    await checkInOne(att[0], bk1._id);
    await checkInOne(att[0], bk1._id);

    // E2: published, upcoming, nothing sold. Gets two hand-made bookings below.
    E.e2 = await h.createPublishedEvent(api, db, orgA, { capacity: 20 });
    await tt(orgA, E.e2, "C", 10, 5);
    await db.collection("bookings").insertMany([
        { attendee: h.oid(att[3].id), event: h.oid(E.e2), items: [], totalAmount: 77, status: "confirmed", checkoutStatus: "failed", createdAt: new Date(), updatedAt: new Date() },
        { attendee: h.oid(att[3].id), event: h.oid(E.e2), items: [], totalAmount: 999, status: "cancelled", checkoutStatus: "refunded", createdAt: new Date(), updatedAt: new Date() }
    ]);

    // E3: draft with a ticket type
    const draft = await api("POST", "/api/events", { token: orgA.token, body: {
        title: "Draft event", description: "d", category: "x", date: new Date(Date.now() + 30 * 86400000).toISOString(),
        venue: { name: "n", address: "a" }, capacity: 10 } });
    E.e3 = draft.data.event._id;
    // New events are published by default, so make this one a draft explicitly
    await db.collection("events").updateOne({ _id: h.oid(E.e3) }, { $set: { status: "draft" } });
    await tt(orgA, E.e3, "D", 5, 4);

    // E4: published, booked, one ticket checked in, then cancelled by the organizer
    E.e4 = await h.createPublishedEvent(api, db, orgA, { capacity: 10 });
    const t4 = await tt(orgA, E.e4, "E", 20, 3);
    const bk4 = (await book(att[3], E.e4, [{ ticketType: t4, quantity: 2 }])).data.booking;
    await checkInOne(att[3], bk4._id);
    assert.equal((await api("PATCH", `/api/events/${E.e4}/cancel`, { token: orgA.token })).status, 200);

    // E5: booked and checked in, then moved into the past
    E.e5 = await h.createPublishedEvent(api, db, orgA, { capacity: 10 });
    const t5 = await tt(orgA, E.e5, "F", 40, 5);
    const bk5 = (await book(att[4], E.e5, [{ ticketType: t5, quantity: 1 }])).data.booking;
    await checkInOne(att[4], bk5._id);
    await db.collection("events").updateOne({ _id: h.oid(E.e5) }, { $set: { date: new Date(Date.now() - 5 * 86400000) } });

    // E6: published, upcoming, no ticket types at all
    E.e6 = await h.createPublishedEvent(api, db, orgA, { capacity: 10 });

    // E7: sold out (zero available)
    E.e7 = await h.createPublishedEvent(api, db, orgA, { capacity: 10 });
    const t7 = await tt(orgA, E.e7, "G", 30, 2);
    assert.equal((await book(att[5], E.e7, [{ ticketType: t7, quantity: 2 }])).status, 201);

    // Another organizer with sales of their own
    E.b = await h.createPublishedEvent(api, db, orgB, { capacity: 10 });
    const tb = await tt(orgB, E.b, "B-only", 1000, 3);
    assert.equal((await book(att[0], E.b, [{ ticketType: tb, quantity: 3 }])).status, 201);
});
after(async () => {
    // remove the hand-made bookings (states the app itself cannot produce) so
    // that npm run verify:db stays clean on the local test database
    await db.collection("bookings").deleteMany({ event: h.oid(E.e2) });
    server.stop();
    await h.mongoose.disconnect();
});

test("authentication and roles: no token 401, attendee 403, organizer 200", async () => {
    assert.equal((await api("GET", DASH)).status, 401);
    assert.equal((await api("GET", DASH, { token: "garbage" })).status, 401);
    const denied = await api("GET", DASH, { token: att[0].token });
    assert.equal(denied.status, 403);
    assert.equal(typeof denied.data.message, "string");
    assert.equal((await api("GET", DASH, { token: orgA.token })).status, 200);
});

test("organizer with no events: all zeros, empty list, no division errors", async () => {
    const res = await api("GET", DASH, { token: orgEmpty.token });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, {
        overview: {
            totalEvents: 0, upcomingEvents: 0, draftEvents: 0, cancelledEvents: 0, completedOrPastEvents: 0,
            totalTicketsSold: 0, totalTicketsAvailable: 0, totalConfirmedBookings: 0, totalRevenue: 0,
            checkedInTickets: 0, checkInRate: 0
        },
        events: []
    });
});

test("overview for an organizer with draft, published, cancelled, past and sold-out events", async () => {
    const res = await api("GET", DASH, { token: orgA.token });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.overview, {
        totalEvents: 7,
        upcomingEvents: 4,          // e1, e2, e6, e7
        draftEvents: 1,             // e3
        cancelledEvents: 1,         // e4
        completedOrPastEvents: 1,   // e5
        totalTicketsSold: 9,        // e1 6 + e5 1 + e7 2 (cancelled event excluded)
        totalTicketsAvailable: 14,  // upcoming only: e1 9 + e2 5 + e6 0 + e7 0
        totalConfirmedBookings: 5,  // e1 2 + e2 1 (hand-made) + e5 1 + e7 1
        totalRevenue: 650.5,        // 550.5 + 40 + 60; e2 'failed' payment and cancelled bookings excluded
        checkedInTickets: 3,        // e1 2 + e5 1 (cancelled event's used ticket excluded)
        checkInRate: 33.3           // 3 / (3 used + 6 valid)
    });
});

test("per-event summaries: multiple ticket types, cancelled bookings, zero sold, zero available, cancelled event", async () => {
    const res = await api("GET", DASH, { token: orgA.token });
    assert.equal(res.data.events.length, 7);

    const e1 = entry(res, E.e1);
    assert.equal(e1.status, "published");
    assert.deepEqual(
        { s: e1.ticketsSold, a: e1.ticketsAvailable, b: e1.confirmedBookings, r: e1.revenue, c: e1.checkedInTickets, rate: e1.checkInRate },
        { s: 6, a: 9, b: 2, r: 550.5, c: 2, rate: 33.3 }, "cancelled booking is not counted anywhere");

    const e2 = entry(res, E.e2);
    assert.deepEqual({ s: e2.ticketsSold, a: e2.ticketsAvailable, b: e2.confirmedBookings, r: e2.revenue, c: e2.checkedInTickets, rate: e2.checkInRate },
        { s: 0, a: 5, b: 1, r: 0, c: 0, rate: 0 }, "zero sold; confirmed-but-not-paid booking gives no revenue; zero denominator -> 0");

    const e3 = entry(res, E.e3);
    assert.equal(e3.status, "draft");
    assert.equal(e3.ticketsSold, 0);

    const e4 = entry(res, E.e4);
    assert.equal(e4.status, "cancelled");
    assert.deepEqual({ s: e4.ticketsSold, a: e4.ticketsAvailable, b: e4.confirmedBookings, r: e4.revenue, c: e4.checkedInTickets },
        { s: 0, a: 0, b: 0, r: 0, c: 1 }, "cancelled event: nothing sold or refundable; the used ticket stays as history");

    const e5 = entry(res, E.e5);
    assert.deepEqual({ s: e5.ticketsSold, b: e5.confirmedBookings, r: e5.revenue, c: e5.checkedInTickets, rate: e5.checkInRate },
        { s: 1, b: 1, r: 40, c: 1, rate: 100 });

    const e6 = entry(res, E.e6);
    assert.deepEqual({ s: e6.ticketsSold, a: e6.ticketsAvailable, b: e6.confirmedBookings, r: e6.revenue }, { s: 0, a: 0, b: 0, r: 0 });

    const e7 = entry(res, E.e7);
    assert.deepEqual({ s: e7.ticketsSold, a: e7.ticketsAvailable, b: e7.confirmedBookings, r: e7.revenue, c: e7.checkedInTickets, rate: e7.checkInRate },
        { s: 2, a: 0, b: 1, r: 60, c: 0, rate: 0 }, "zero available; no tickets checked in yet");

    for (const e of res.data.events) {
        assert.ok(e.title && e.date && typeof e.capacity === "number" && typeof e.allocatedTicketQuantity === "number");
    }
    const dates = res.data.events.map(e => new Date(e.date).getTime());
    assert.deepEqual(dates, [...dates].sort((a, b) => b - a), "newest event date first");
});

test("overview sums equal the sums of the per-event entries over non-cancelled events", async () => {
    const { overview, events } = (await api("GET", DASH, { token: orgA.token })).data;
    const live = events.filter(e => e.status !== "cancelled");
    const sum = (k) => live.reduce((s, e) => s + e[k], 0);
    assert.equal(overview.totalTicketsSold, sum("ticketsSold"));
    assert.equal(overview.totalConfirmedBookings, sum("confirmedBookings"));
    assert.equal(overview.totalRevenue, sum("revenue"));
});

test("scoped to the authenticated organizer: another organizer's data never leaks, client-supplied ids are ignored", async () => {
    const a = (await api("GET", DASH, { token: orgA.token })).data;
    const b = (await api("GET", DASH, { token: orgB.token })).data;
    assert.equal(b.overview.totalEvents, 1);
    assert.equal(b.overview.totalRevenue, 3000);
    assert.equal(b.overview.totalTicketsSold, 3);
    assert.equal(b.events.length, 1);
    assert.equal(b.events[0]._id, E.b);
    assert.ok(!a.events.some(e => e._id === E.b));
    assert.ok(!b.events.some(e => e._id === E.e1));

    // query string / body ids carry no authority
    const spoof = await api("GET", `${DASH}?organizer=${orgB.id}&organizerId=${orgB.id}&userId=${orgB.id}`, { token: orgA.token });
    assert.deepEqual(spoof.data, a);
});

test("read-only: the endpoint modifies no records", async () => {
    const snapshot = async () => JSON.stringify(await Promise.all(
        ["events", "tickettypes", "bookings", "tickets"].map(c => db.collection(c).find({}).sort({ _id: 1 }).toArray())));
    const before = await snapshot();
    for (let i = 0; i < 3; i++) {
        assert.equal((await api("GET", DASH, { token: orgA.token })).status, 200);
        assert.equal((await api("GET", DASH, { token: orgB.token })).status, 200);
    }
    assert.equal(await snapshot(), before);
});

test("stats follow the data: a cancellation changes sold/available/revenue", async () => {
    const before = (await api("GET", DASH, { token: orgA.token })).data.overview;
    const bookings = (await api("GET", "/api/bookings/my-bookings", { token: att[5].token })).data.bookings;
    const b7 = bookings.find(b => b.event._id === E.e7);
    assert.equal((await api("PATCH", `/api/bookings/${b7._id}/cancel`, { token: att[5].token })).status, 200);
    const after = (await api("GET", DASH, { token: orgA.token })).data.overview;
    assert.equal(after.totalTicketsSold, before.totalTicketsSold - 2);
    assert.equal(after.totalTicketsAvailable, before.totalTicketsAvailable + 2);
    assert.equal(after.totalConfirmedBookings, before.totalConfirmedBookings - 1);
    assert.equal(after.totalRevenue, before.totalRevenue - 60);
    assert.equal(after.checkedInTickets, before.checkedInTickets);
});
