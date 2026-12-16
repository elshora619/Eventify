const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { spawnSync } = require("child_process");
const h = require("./helpers");

const INDEX_NAME = "reporter_1_reportedUser_1_event_1_reason_1";
const SCRIPT = path.join(__dirname, "..", "scripts", "create-flag-unique-index.js");

let server, api, db, org, org2, atts;

const book = (user, eventId, ticketType) =>
    api("POST", "/api/bookings", { token: user.token, body: { eventId, items: [{ ticketType, quantity: 1 }] } });
const flag = (user, body) => api("POST", "/api/flags", { token: user.token, body });
const flagCount = (filter) => db.collection("flags").countDocuments(filter);

async function eventWithBookings(users) {
    const eventId = await h.createPublishedEvent(api, db, org, { capacity: 50 });
    const tt = await h.createTicketType(api, org, eventId, { quantity: 20 });
    for (const u of users) assert.equal((await book(u, eventId, tt.data.ticketType._id)).status, 201);
    return eventId;
}

before(async () => {
    server = await h.startServer({ port: 5622 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    org = await h.register(api, "organizer", "flagOrg");
    org2 = await h.register(api, "organizer", "flagOrg2");
    atts = await h.registerMany(api, 4);
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

test("the Flag collection has the unique compound index with the agreed name", async () => {
    const idx = (await db.collection("flags").indexes()).find(i => i.name === INDEX_NAME);
    assert.ok(idx, "index exists in the local test database");
    assert.deepEqual(idx.key, { reporter: 1, reportedUser: 1, event: 1, reason: 1 });
    assert.equal(idx.unique, true);
});

test("normal creation, then a sequential duplicate gets the friendly 409", async () => {
    const eventId = await eventWithBookings([atts[0]]);
    const body = { eventId, reportedUser: org.id, reason: "event_misrepresentation", description: "first" };
    const first = await flag(atts[0], body);
    assert.equal(first.status, 201);
    assert.equal(first.data.flag.reason, "event_misrepresentation");
    const second = await flag(atts[0], body);
    assert.equal(second.status, 409);
    assert.equal(second.data.message, "You have already submitted this flag");
    assert.equal(await flagCount({ event: h.oid(eventId) }), 1);
});

test("concurrent duplicates (30 simultaneous requests, 3 rounds): exactly one record, the rest 409, never 500", async () => {
    for (let round = 0; round < 3; round++) {
        const eventId = await eventWithBookings([atts[1]]);
        const body = { eventId, reportedUser: org.id, reason: "event_misrepresentation" };
        const results = await Promise.all(Array.from({ length: 30 }, () => flag(atts[1], body)));
        const counts = h.countBy(results);
        console.log(`  round ${round}: ${JSON.stringify(counts)}`);
        assert.equal(counts[201], 1, JSON.stringify(counts));
        assert.equal(counts[409], 29, JSON.stringify(counts));
        assert.ok(results.every(r => r.status !== 500));
        assert.ok(results.filter(r => r.status === 409).every(r => typeof r.data.message === "string"));
        assert.equal(await flagCount({ event: h.oid(eventId), reporter: h.oid(atts[1].id) }), 1);
    }
});

test("organizer no-show flags are also unique under a race", async () => {
    const eventId = await eventWithBookings([atts[2]]);
    await db.collection("events").updateOne({ _id: h.oid(eventId) }, { $set: { date: new Date(Date.now() - 86400000) } });
    const body = { eventId, reportedUser: atts[2].id, reason: "attendee_no_show" };
    const results = await Promise.all(Array.from({ length: 20 }, () => flag(org, body)));
    const counts = h.countBy(results);
    assert.equal(counts[201], 1, JSON.stringify(counts));
    assert.equal(counts[409], 19, JSON.stringify(counts));
});

test("allowed combinations still work: different reasons, different events, different reporters", async () => {
    // different reasons for the same event (event must be cancelled for the first one)
    const cancelled = await eventWithBookings([atts[0], atts[1]]);
    assert.equal((await api("PATCH", `/api/events/${cancelled}/cancel`, { token: org.token })).status, 200);
    const base = { eventId: cancelled, reportedUser: org.id };
    assert.equal((await flag(atts[0], { ...base, reason: "event_cancelled_without_notice" })).status, 201);
    assert.equal((await flag(atts[0], { ...base, reason: "event_misrepresentation" })).status, 201);
    // another reporter, same event and reason
    assert.equal((await flag(atts[1], { ...base, reason: "event_cancelled_without_notice" })).status, 201);
    assert.equal((await flag(atts[1], { ...base, reason: "event_cancelled_without_notice" })).status, 409);
    // different event, same reporter and reason
    const another = await eventWithBookings([atts[0]]);
    assert.equal((await flag(atts[0], { eventId: another, reportedUser: org.id, reason: "event_misrepresentation" })).status, 201);
    assert.equal(await flagCount({ event: h.oid(cancelled) }), 3);
});

test("existing validation is unchanged: invalid reasons and relationship checks still apply", async () => {
    const eventId = await eventWithBookings([atts[3]]);
    const base = { eventId, reportedUser: org.id };
    assert.equal((await flag(atts[3], { ...base, reason: "made_up" })).status, 400);
    assert.equal((await flag(atts[3], { ...base, reason: "attendee_no_show" })).status, 400);
    assert.equal((await flag(atts[3], { ...base, reason: "event_cancelled_without_notice" })).status, 400, "event not cancelled");
    assert.equal((await flag(atts[3], { eventId, reportedUser: org2.id, reason: "event_misrepresentation" })).status, 400, "not the organizer");
    assert.equal((await flag(atts[0], { ...base, reason: "event_misrepresentation" })).status, 403, "no booking for this event");
    assert.equal((await flag(atts[3], { ...base, reportedUser: atts[3].id, reason: "event_misrepresentation" })).status, 400, "self");
    assert.equal((await api("POST", "/api/flags", { body: { ...base, reason: "event_misrepresentation" } })).status, 401);
    assert.equal(await flagCount({ event: h.oid(eventId) }), 0);
});

// ---- The index script, against a SEPARATE local database only ----
function runScript(uri, ...args) {
    assert.match(uri, /127\.0\.0\.1:27117/, "script test must only target the local test server");
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, MONGO_URI: uri }, encoding: "utf8" });
    return { code: r.status, out: r.stdout + r.stderr };
}

test("index script: dry run by default, refuses to apply while duplicates exist, applies once they are gone", async () => {
    const dbName = "eventify_flagidx_test";
    const uri = `mongodb://127.0.0.1:27117/${dbName}?replicaSet=rs0`;
    const scratch = h.mongoose.connection.client.db(dbName);
    await scratch.dropDatabase();
    const flags = scratch.collection("flags");
    const dup = { reporter: h.oid(atts[0].id), reportedUser: h.oid(org.id), event: h.oid(org.id), reason: "event_misrepresentation" };
    await flags.insertMany([{ ...dup, description: "a" }, { ...dup, description: "b" }, { ...dup, reason: "event_cancelled_without_notice" }]);
    const names = async () => (await flags.indexes()).map(i => i.name);
    const docsBefore = JSON.stringify(await flags.find({}).sort({ _id: 1 }).toArray());

    // 1. no arguments = dry run: reports the duplicate, changes nothing
    let r = runScript(uri);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Duplicate flag groups blocking the index: 1/);
    assert.match(r.out, /Dry run only. Nothing was changed./);
    assert.ok(!(await names()).includes(INDEX_NAME));
    assert.ok(!/@/.test(r.out), "no emails in the output (ids only)");

    // 2. --apply with duplicates: refuses, exit code 1, nothing deleted or created
    r = runScript(uri, "--apply");
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /Refusing to create the index while duplicates exist/);
    assert.ok(!(await names()).includes(INDEX_NAME));
    assert.equal(JSON.stringify(await flags.find({}).sort({ _id: 1 }).toArray()), docsBefore, "no record was modified or deleted");

    // 3. after the (test-only) duplicate is removed, --apply creates the unique index
    const victim = await flags.findOne({ description: "b" });
    await flags.deleteOne({ _id: victim._id });
    r = runScript(uri, "--apply");
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Unique index created/);
    const idx = (await flags.indexes()).find(i => i.name === INDEX_NAME);
    assert.ok(idx && idx.unique);

    // 4. running it again is a no-op
    r = runScript(uri, "--apply");
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Nothing to do/);

    await scratch.dropDatabase();
});
