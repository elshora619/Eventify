const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, org, orgGone, att, other, E = {}, B = {};

const book = (user, eventId, ticketType, quantity = 1) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items: [{ ticketType, quantity }] } });
const hasOnlyPublicOrganizerFields = (o) =>
    assert.deepEqual(Object.keys(o).sort(), ["_id", "name"]);

before(async () => {
    server = await h.startServer({ port: 5621 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    org = await h.register(api, "organizer", "infoOrg");
    orgGone = await h.register(api, "organizer", "infoGone");
    att = await h.register(api, "attendee", "infoAtt");
    other = await h.register(api, "attendee", "infoOther");

    const make = async (organizer, key, quantity = 5) => {
        E[key] = await h.createPublishedEvent(api, db, organizer, { capacity: 50 });
        const t = await h.createTicketType(api, organizer, E[key], { quantity });
        const r = await book(att, E[key], t.data.ticketType._id);
        assert.equal(r.status, 201);
        B[key] = r.data.booking._id;
        return t.data.ticketType._id;
    };
    await make(org, "upcoming");
    await make(org, "cancelled");
    await make(org, "past");
    await make(orgGone, "gone");

    // cancelled event (through the API), past event, deleted organizer (test DB only)
    assert.equal((await api("PATCH", `/api/events/${E.cancelled}/cancel`, { token: org.token })).status, 200);
    await db.collection("events").updateOne({ _id: h.oid(E.past) }, { $set: { date: new Date(Date.now() - 3 * 86400000) } });
    await db.collection("users").deleteOne({ _id: h.oid(orgGone.id) });
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

test("GET /bookings/my-bookings includes {_id, name} of the organizer and nothing else", async () => {
    const res = await api("GET", "/api/bookings/my-bookings", { token: att.token });
    assert.equal(res.status, 200);
    for (const key of ["upcoming", "cancelled", "past"]) {
        const b = res.data.bookings.find(x => x._id === B[key]);
        assert.ok(b, key);
        assert.equal(b.event._id, E[key]);
        assert.equal(b.event.organizer._id, org.id, key);
        assert.equal(b.event.organizer.name, "Test infoOrg");
        hasOnlyPublicOrganizerFields(b.event.organizer);
        // existing fields preserved
        assert.ok(b.event.title && b.event.date && b.event.venue && b.event.status);
        assert.ok(["items", "totalAmount", "status", "checkoutStatus"].every(k => k in b));
        assert.ok(b.items[0].ticketType.name);
    }
    assert.equal(res.data.bookings.find(x => x._id === B.cancelled).event.status, "cancelled");
    assert.equal(res.data.bookings.find(x => x._id === B.cancelled).status, "cancelled");
    const text = JSON.stringify(res.data);
    assert.ok(!text.includes("@eventify-test.com"), "no email addresses");
    assert.ok(!/password|\$2[aby]\$/.test(text), "no password data");
});

test("GET /bookings/:id includes the organizer for upcoming, cancelled and past events", async () => {
    for (const key of ["upcoming", "cancelled", "past"]) {
        const res = await api("GET", `/api/bookings/${B[key]}`, { token: att.token });
        assert.equal(res.status, 200, key);
        assert.equal(res.data.booking.event.organizer._id, org.id, key);
        assert.equal(res.data.booking.event.organizer.name, "Test infoOrg");
        hasOnlyPublicOrganizerFields(res.data.booking.event.organizer);
        assert.ok(res.data.booking.event.title);
        assert.equal(res.data.booking.status, key === "cancelled" ? "cancelled" : "confirmed");
    }
});

test("GET /tickets/my-tickets includes the organizer for upcoming, cancelled and past events", async () => {
    const res = await api("GET", "/api/tickets/my-tickets", { token: att.token });
    assert.equal(res.status, 200);
    for (const key of ["upcoming", "cancelled", "past"]) {
        const t = res.data.tickets.find(x => x.event._id === E[key]);
        assert.ok(t, key);
        assert.equal(t.event.organizer._id, org.id, key);
        assert.equal(t.event.organizer.name, "Test infoOrg");
        hasOnlyPublicOrganizerFields(t.event.organizer);
        assert.ok(t.event.title && t.event.date && t.event.venue);
        assert.ok(t.ticketType.name && t.booking.status);
    }
    const text = JSON.stringify(res.data);
    assert.ok(!text.includes("@eventify-test.com") && !/password/.test(text));
});

test("QR token rules are unchanged: only valid tickets expose a token", async () => {
    const res = await api("GET", "/api/tickets/my-tickets", { token: att.token });
    const byEvent = (k) => res.data.tickets.find(x => x.event._id === E[k]);
    assert.equal(byEvent("upcoming").status, "valid");
    assert.match(byEvent("upcoming").qrCodeToken, /^[0-9a-f]{64}$/);
    assert.equal(byEvent("cancelled").status, "cancelled");
    assert.equal(byEvent("cancelled").qrCodeToken, null);

    // check in the upcoming ticket -> used -> no token any more
    const checkin = await api("POST", "/api/tickets/check-in", { token: org.token, body: { qrCodeToken: byEvent("upcoming").qrCodeToken } });
    assert.equal(checkin.status, 200);
    const after = (await api("GET", "/api/tickets/my-tickets", { token: att.token })).data.tickets.find(x => x.event._id === E.upcoming);
    assert.equal(after.status, "used");
    assert.equal(after.qrCodeToken, null);
    assert.equal(after.event.organizer._id, org.id);
});

test("deleted organizer: all three endpoints still respond; the organizer is null", async () => {
    const bookings = await api("GET", "/api/bookings/my-bookings", { token: att.token });
    assert.equal(bookings.status, 200);
    const b = bookings.data.bookings.find(x => x._id === B.gone);
    assert.equal(b.event._id, E.gone);
    assert.equal(b.event.organizer, null);
    assert.ok(b.event.title);

    const one = await api("GET", `/api/bookings/${B.gone}`, { token: att.token });
    assert.equal(one.status, 200);
    assert.equal(one.data.booking.event.organizer, null);

    const tickets = await api("GET", "/api/tickets/my-tickets", { token: att.token });
    assert.equal(tickets.status, 200);
    const t = tickets.data.tickets.find(x => x.event._id === E.gone);
    assert.equal(t.event.organizer, null);
    assert.equal(t.status, "valid");
});

test("ownership is unchanged: attendees only see their own bookings and tickets", async () => {
    assert.equal((await api("GET", `/api/bookings/${B.upcoming}`, { token: other.token })).status, 404);
    const mine = await api("GET", "/api/bookings/my-bookings", { token: other.token });
    assert.equal(mine.status, 200);
    assert.equal(mine.data.count, 0);
    const tickets = await api("GET", "/api/tickets/my-tickets", { token: other.token });
    assert.equal(tickets.data.count, 0);
    assert.equal((await api("GET", "/api/bookings/my-bookings")).status, 401);
    assert.equal((await api("GET", "/api/tickets/my-tickets", { token: org.token })).status, 403);
    assert.equal((await api("GET", `/api/bookings/${B.upcoming}`, { token: org.token })).status, 403);
});

test("the organizer id from a booking is accepted by the flag API; any other user id is refused", async () => {
    const bk = (await api("GET", `/api/bookings/${B.cancelled}`, { token: att.token })).data.booking;
    const good = await api("POST", "/api/flags", { token: att.token, body: {
        eventId: bk.event._id, reportedUser: bk.event.organizer._id, reason: "event_cancelled_without_notice" } });
    assert.equal(good.status, 201, JSON.stringify(good.data));
    const wrong = await api("POST", "/api/flags", { token: att.token, body: {
        eventId: bk.event._id, reportedUser: other.id, reason: "event_misrepresentation" } });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.data.message, "You can only flag the organizer of this event");
});
