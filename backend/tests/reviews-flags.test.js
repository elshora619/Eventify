const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, organizer, other, attendees;
before(async () => {
    server = await h.startServer({ port: 5615 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    organizer = await h.register(api, "organizer", "org");
    other = await h.register(api, "organizer", "org2");
    attendees = await h.registerMany(api, 6);
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

const book = (user, eventId, ticketType) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items: [{ ticketType, quantity: 1 }] } });
const checkIn = (qr) => api("POST", "/api/tickets/check-in", { token: organizer.token, body: { qrCodeToken: qr } });
const flag = (user, body) => api("POST", "/api/flags", { token: user.token, body });

async function fixture() {
    const eventId = await h.createPublishedEvent(api, db, organizer, { capacity: 50 });
    const tt = await h.createTicketType(api, organizer, eventId, { quantity: 20 });
    return { eventId, ticketTypeId: tt.data.ticketType._id };
}
async function attend(user, eventId, ticketTypeId) {
    const b = await book(user, eventId, ticketTypeId);
    const t = (await api("GET", "/api/tickets/my-tickets", { token: user.token })).data.tickets
        .find(x => x.booking._id === b.data.booking._id);
    assert.equal((await checkIn(t.qrCodeToken)).status, 200);
}

test("reviews and comments: only checked-in attendees; one review per attendee, also under a race", async () => {
    const { eventId, ticketTypeId } = await fixture();
    const [attended, booked, stranger] = attendees;
    await attend(attended, eventId, ticketTypeId);
    await book(booked, eventId, ticketTypeId);

    assert.equal((await api("POST", `/api/events/${eventId}/reviews`, { token: booked.token, body: { rating: 5 } })).status, 403);
    assert.equal((await api("POST", `/api/events/${eventId}/reviews`, { token: stranger.token, body: { rating: 5 } })).status, 403);
    assert.equal((await api("POST", `/api/events/${eventId}/comments`, { token: booked.token, body: { content: "hi" } })).status, 403);
    assert.equal((await api("POST", `/api/events/${eventId}/reviews`, { token: organizer.token, body: { rating: 5 } })).status, 403, "organizers cannot review");
    for (const rating of [0, 6, 3.5, "4", null, undefined]) {
        assert.equal((await api("POST", `/api/events/${eventId}/reviews`, { token: attended.token, body: { rating } })).status, 400);
    }
    const results = await Promise.all(Array.from({ length: 10 }, () =>
        api("POST", `/api/events/${eventId}/reviews`, { token: attended.token, body: { rating: 4 } })));
    assert.equal(results.filter(r => r.status === 201).length, 1, JSON.stringify(h.countBy(results)));
    assert.equal(results.filter(r => r.status === 409).length, 9);
    assert.equal(await db.collection("reviews").countDocuments({ event: h.oid(eventId) }), 1);

    const c = await api("POST", `/api/events/${eventId}/comments`, { token: attended.token, body: { content: "  Great  " } });
    assert.equal(c.status, 201);
    assert.equal(c.data.comment.content, "Great");
    assert.equal(c.data.comment.attendee, attended.id);
    assert.equal(c.data.comment.event, eventId);
    assert.equal((await api("POST", `/api/events/${eventId}/comments`, { token: attended.token, body: { content: "   " } })).status, 400);
    assert.equal((await api("POST", `/api/events/${eventId}/comments`, { token: attended.token, body: { content: "x".repeat(1001) } })).status, 400);
    assert.equal((await api("POST", `/api/events/${eventId}/comments`, { token: attended.token, body: { content: { a: 1 } } })).status, 400);
    const list = await api("GET", `/api/events/${eventId}/comments`);
    assert.equal(list.data.totalComments, 1);
});

test("flag rules: attendee -> organizer", async () => {
    const { eventId, ticketTypeId } = await fixture();
    const [a1, a2] = attendees;
    await book(a1, eventId, ticketTypeId);
    const base = { eventId, reportedUser: organizer.id, reason: "event_misrepresentation" };

    assert.equal((await api("POST", "/api/flags", { body: base })).status, 401);
    assert.equal((await flag(a2, base)).status, 403, "no booking for this event");
    assert.equal((await flag(a1, { ...base, reason: "attendee_no_show" })).status, 400, "attendees cannot use the no-show reason");
    assert.equal((await flag(a1, { ...base, reason: "bogus" })).status, 400);
    assert.equal((await flag(a1, { ...base, reportedUser: a2.id })).status, 400, "unrelated user");
    assert.equal((await flag(a1, { ...base, reportedUser: a1.id })).status, 400, "self");
    assert.equal((await flag(a1, { ...base, reportedUser: "abc" })).status, 400);
    assert.equal((await flag(a1, { eventId })).status, 400);
    assert.equal((await flag(a1, { ...base, reason: "event_cancelled_without_notice" })).status, 400, "event is not cancelled");

    const ok = await flag(a1, base);
    assert.equal(ok.status, 201);
    assert.equal(ok.data.flag.status, "pending");
    assert.equal((await flag(a1, base)).status, 409, "duplicate");
    assert.equal((await flag(a1, { ...base, reason: "event_misrepresentation", description: "other text" })).status, 409);

    // after the organizer cancels the event, the booking is auto-cancelled; the attendee may still report it
    assert.equal((await api("PATCH", `/api/events/${eventId}/cancel`, { token: organizer.token })).status, 200);
    assert.equal((await flag(a1, { ...base, reason: "event_cancelled_without_notice" })).status, 201);
    assert.equal((await flag(a2, { ...base, reason: "event_cancelled_without_notice" })).status, 403);

    const mine = await api("GET", "/api/flags/my-flags", { token: a1.token });
    assert.equal(mine.data.count, 2);
    assert.equal((await api("GET", "/api/flags/my-flags", { token: a2.token })).data.count, 0, "others' flags are not visible");
});

test("flag rules: organizer -> attendee no-show", async () => {
    const { eventId, ticketTypeId } = await fixture();
    const [a1, a2, a3] = attendees;
    await book(a1, eventId, ticketTypeId);          // no-show
    await attend(a2, eventId, ticketTypeId);        // attended
    const base = { eventId, reportedUser: a1.id, reason: "attendee_no_show" };

    assert.equal((await flag(organizer, base)).status, 400, "event has not taken place yet");
    await db.collection("events").updateOne({ _id: h.oid(eventId) }, { $set: { date: new Date(Date.now() - 3600 * 1000) } });
    assert.equal((await flag(other, base)).status, 403, "not the owner");
    assert.equal((await flag(organizer, { ...base, reason: "event_misrepresentation" })).status, 400);
    assert.equal((await flag(organizer, { ...base, reportedUser: a3.id })).status, 400, "no booking");
    assert.equal((await flag(organizer, { ...base, reportedUser: a2.id })).status, 400, "attendee was checked in");
    assert.equal((await flag(organizer, { ...base, reportedUser: organizer.id })).status, 400, "self");
    assert.equal((await flag(organizer, base)).status, 201);
    assert.equal((await flag(organizer, base)).status, 409, "duplicate");
});

test("simultaneous duplicate flags: the unique index lets exactly one through (local DB only)", async () => {
    const { eventId, ticketTypeId } = await fixture();
    const a = attendees[3];
    await book(a, eventId, ticketTypeId);
    const body = { eventId, reportedUser: organizer.id, reason: "event_misrepresentation" };

    const results = await Promise.all(Array.from({ length: 10 }, () => flag(a, body)));
    console.log("  simultaneous duplicate flags:", JSON.stringify(h.countBy(results)));
    assert.equal(results.filter(r => r.status === 201).length, 1);
    assert.equal(results.filter(r => r.status === 409).length, 9);
    assert.equal(await db.collection("flags").countDocuments({ event: h.oid(eventId) }), 1);
});
