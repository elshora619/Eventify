const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { spawnSync } = require("child_process");
const path = require("path");
const h = require("./helpers");

let server, api, db;
before(async () => {
    server = await h.startServer({ port: 5614 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

const reg = (body) => api("POST", "/api/auth/register", { body });
const good = () => ({ name: "Test Person", email: `p.${h.unique()}@eventify-test.com`, password: h.PASSWORD });

test("registration validates the real password, not the hash", async () => {
    for (const password of ["a", "1234567", "", undefined, 12345678, { a: 1 }, ["12345678"], "x".repeat(73)]) {
        const res = await reg({ ...good(), password });
        assert.equal(res.status, 400, `password ${JSON.stringify(password)} -> ${res.status}`);
        assert.ok(!/bcrypt|stack/i.test(JSON.stringify(res.data)));
    }
    assert.equal((await reg({ ...good(), password: "12345678" })).status, 201);
    assert.equal((await reg({ ...good(), password: "é".repeat(36) })).status, 201, "72 bytes is the limit");
    assert.equal((await reg({ ...good(), password: "é".repeat(37) })).status, 400, "74 bytes is too long");
});

test("registration role handling", async () => {
    let res = await reg(good());
    assert.deepEqual(res.data.user.roles, ["attendee"]);
    res = await reg({ ...good(), role: "organizer" });
    assert.equal(res.status, 201);
    assert.deepEqual(res.data.user.roles, ["organizer"]);
    res = await reg({ ...good(), role: "attendee" });
    assert.deepEqual(res.data.user.roles, ["attendee"]);
    for (const role of ["admin", ["organizer"], ["attendee", "organizer"], { $ne: 1 }, 5, ""]) {
        res = await reg({ ...good(), role });
        assert.equal(res.status, role === "" ? 201 : 400, `role ${JSON.stringify(role)} -> ${res.status}`);
    }
    // a "roles" array in the body must never be honoured
    res = await reg({ ...good(), roles: ["organizer"] });
    assert.deepEqual(res.data.user.roles, ["attendee"]);
});

test("missing / malformed request bodies return 400, never 500 or a stack trace", async () => {
    for (const [method, url] of [["POST", "/api/auth/register"], ["POST", "/api/auth/login"]]) {
        const res = await api(method, url);
        assert.equal(res.status, 400, `${url} without body`);
    }
    const org = await h.register(api, "organizer", "org");
    assert.equal((await api("POST", "/api/events", { token: org.token })).status, 400);
    const eventId = await h.createPublishedEvent(api, db, org);
    assert.equal((await api("PUT", `/api/events/${eventId}`, { token: org.token })).status, 200);

    const bad = await api("POST", "/api/auth/login", { raw: "{ not json" });
    assert.equal(bad.status, 400);
    assert.equal(bad.data.message, "Invalid JSON in request body");
    assert.ok(!JSON.stringify(bad.data).includes("at "), "no stack trace");
    assert.equal((await api("POST", "/api/auth/login", { body: { email: { $gt: "" }, password: { $gt: "" } } })).status, 400);
    assert.equal((await api("POST", "/api/auth/login", { body: { email: ["a"], password: "x" } })).status, 400);
});

test("input validation errors are 400 and duplicate registration is 409 (also when simultaneous)", async () => {
    assert.equal((await reg({ ...good(), name: "A" })).status, 400);
    assert.equal((await reg({ ...good(), email: "not-an-email" })).status, 400);
    const user = good();
    const results = await Promise.all(Array.from({ length: 8 }, () => reg(user)));
    assert.equal(results.filter(r => r.status === 201).length, 1);
    assert.equal(results.filter(r => r.status === 409).length, 7, JSON.stringify(h.countBy(results)));
});

test("login works and does not reveal which part was wrong", async () => {
    const user = good();
    await reg(user);
    const ok = await api("POST", "/api/auth/login", { body: { email: user.email.toUpperCase(), password: user.password } });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.token);
    assert.equal(ok.data.user.password, undefined);
    const wrongPw = await api("POST", "/api/auth/login", { body: { email: user.email, password: "wrong-password" } });
    const noUser = await api("POST", "/api/auth/login", { body: { email: "nobody@eventify-test.com", password: "wrong-password" } });
    assert.equal(wrongPw.status, 401);
    assert.deepEqual(wrongPw.data, noUser.data);
});

test("JWT checks: missing, garbage, tampered, expired, alg=none, deleted user", async () => {
    const u = await h.register(api, undefined, "jwt");
    const me = (token) => api("GET", "/api/auth/me", { token });
    assert.equal((await me(u.token)).status, 200);
    assert.equal((await api("GET", "/api/auth/me")).status, 401);
    assert.equal((await me("garbage")).status, 401);
    assert.equal((await me(u.token.slice(0, -3) + "abc")).status, 401);
    const secret = require("dotenv").parse(require("fs").readFileSync(path.join(__dirname, "..", ".env"))).JWT_SECRET;
    assert.equal((await me(jwt.sign({ id: u.id }, secret, { expiresIn: -10 }))).status, 401, "expired");
    assert.equal((await me(jwt.sign({ id: u.id }, "another-secret"))).status, 401, "wrong secret");
    const none = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url") + "." +
        Buffer.from(JSON.stringify({ id: u.id })).toString("base64url") + ".";
    assert.equal((await me(none)).status, 401, "alg none");
    assert.equal((await me(jwt.sign({ id: u.id }, secret, { algorithm: "HS512" }))).status, 401, "HS512 not allowed");
    assert.equal((await me(jwt.sign({ id: u.id }, secret, { algorithm: "HS256", expiresIn: "1h" }))).status, 200, "valid HS256 token (as issued before this change)");
    await db.collection("users").deleteOne({ _id: h.oid(u.id) });
    assert.equal((await me(u.token)).status, 401, "user no longer exists");
});

test("role-based authorization and unknown routes", async () => {
    const att = await h.register(api, undefined, "att");
    const org = await h.register(api, "organizer", "org");
    assert.equal((await api("POST", "/api/events", { token: att.token, body: {} })).status, 403);
    assert.equal((await api("GET", "/api/events/my-events", { token: att.token })).status, 403);
    assert.equal((await api("POST", "/api/bookings", { token: org.token, body: {} })).status, 403);
    assert.equal((await api("GET", "/api/tickets/my-tickets", { token: org.token })).status, 403);
    assert.equal((await api("POST", "/api/tickets/check-in", { token: att.token, body: {} })).status, 403);
    assert.equal((await api("GET", "/api/events/my-events")).status, 401);
    const gone = await api("GET", "/api/auth/organizer-test", { token: org.token });
    assert.equal(gone.status, 404);
    assert.deepEqual(gone.data, { message: "Route not found" });
    const nope = await api("GET", "/api/does-not-exist");
    assert.equal(nope.status, 404);
    assert.ok(nope.data.message);
    for (const url of ["/api/events/abc", "/api/events/abc/reviews", "/api/events/abc/comments", "/api/events/abc/available-ticket-types"]) {
        assert.equal((await api("GET", url)).status, 400, url);
    }
    assert.equal((await api("POST", "/api/events/abc/ticket-types", { token: org.token, body: { name: "x", price: 1, totalQuantity: 1 } })).status, 400);
    assert.equal((await api("PUT", "/api/events/abc", { token: org.token, body: {} })).status, 400);
    assert.equal((await api("PATCH", "/api/events/abc/cancel", { token: org.token })).status, 400);
    assert.equal((await api("GET", "/api/bookings/abc", { token: att.token })).status, 400);
    assert.equal((await api("POST", "/api/events/abc/ai-summary", { token: org.token })).status, 400);
});

test("server refuses to start with missing/invalid configuration (names only, no values)", () => {
    const run = (env) => spawnSync(process.execPath, [path.join(__dirname, "..", "src", "server.js")], {
        cwd: path.join(__dirname, ".."), encoding: "utf8", timeout: 15000,
        env: { PATH: process.env.PATH, PORT: "5699", MONGO_URI: process.env.TEST_MONGO_URI, JWT_SECRET: "s3cret-value", JWT_EXPIRES_IN: "1h", ...env }
    });
    let r = run({ JWT_SECRET: "" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr + r.stdout, /Missing required environment variables: JWT_SECRET/);
    r = run({ JWT_EXPIRES_IN: "" });
    assert.match(r.stderr + r.stdout, /JWT_EXPIRES_IN/);
    r = run({ JWT_EXPIRES_IN: "banana" });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr + r.stdout, /Invalid JWT configuration/);
    assert.ok(!(r.stderr + r.stdout).includes("s3cret-value"), "secret never printed");
});
