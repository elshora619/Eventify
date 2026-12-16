/*
 * Shared helpers for the integration / concurrency tests.
 *
 *   TEST_MONGO_URI=mongodb://127.0.0.1:27017/eventify_test?replicaSet=rs0 \
 *   node --test --test-concurrency=1 "tests/*.test.js"
 *
 * The tests start their own API server (child process) against TEST_MONGO_URI
 * and create fresh users/events for every scenario. They refuse to run
 * against a non-local database unless ALLOW_REMOTE_TEST_DB=yes is set.
 */
const path = require("path");
const { spawn } = require("child_process");
const mongoose = require("mongoose");

const MONGO_URI = process.env.TEST_MONGO_URI;
if (!MONGO_URI) {
    throw new Error("Set TEST_MONGO_URI (a replica set; transactions need one).");
}
if (!/127\.0\.0\.1|localhost/.test(MONGO_URI) && process.env.ALLOW_REMOTE_TEST_DB !== "yes") {
    throw new Error("Refusing to run tests against a non-local database. Set ALLOW_REMOTE_TEST_DB=yes to override.");
}

const PASSWORD = "TestPassword123!";
let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function startServer({ port, env = {} }) {
    const child = spawn(process.execPath, [path.join(__dirname, "..", "src", "server.js")], {
        cwd: path.join(__dirname, ".."),
        env: { ...process.env, PORT: String(port), MONGO_URI, ...env },
        stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    child.stdout.on("data", d => (output += d));
    child.stderr.on("data", d => (output += d));
    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Server did not start:\n" + output)), 20000);
        const poll = setInterval(() => {
            if (/Server running/.test(output)) { clearTimeout(timer); clearInterval(poll); resolve(); }
        }, 100);
        child.on("exit", code => { clearTimeout(timer); clearInterval(poll); reject(new Error(`Server exited (${code}):\n${output}`)); });
    });
    return { child, port, base: `http://127.0.0.1:${port}`, getOutput: () => output, stop: () => child.kill() };
}

function makeApi(base) {
    return async function api(method, url, { token, body, raw } = {}) {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";
        const res = await fetch(base + url, {
            method,
            headers,
            body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined
        });
        const text = await res.text();
        let data;
        try { data = JSON.parse(text); } catch { data = { _text: text }; }
        return { status: res.status, data };
    };
}

async function connectDb() {
    await mongoose.connect(MONGO_URI);
    // Make sure the unique indexes declared in the models exist locally
    for (const name of ["User", "Review", "TicketType", "Ticket", "Booking", "Event", "Flag", "Comment"]) {
        require(`../src/models/${name}`);
    }
    await Promise.all(Object.values(mongoose.models).map(m => m.init()));
    // The Flag model does not auto-build its unique index (see Flag.js);
    // build it explicitly in the local test database.
    await mongoose.models.Flag.createIndexes();
    return mongoose.connection.db;
}

// Register a user through the API and return { id, token, email }
async function register(api, role, label = "user") {
    const email = `${label}.${unique()}@eventify-test.com`;
    const body = { name: `Test ${label}`, email, password: PASSWORD };
    if (role) body.role = role;
    const res = await api("POST", "/api/auth/register", { body });
    if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.data)}`);
    return { id: res.data.user.id, token: res.data.token, email };
}

async function registerMany(api, count, label = "attendee") {
    const users = [];
    for (let i = 0; i < count; i += 20) {
        const batch = await Promise.all(
            Array.from({ length: Math.min(20, count - i) }, () => register(api, undefined, label))
        );
        users.push(...batch);
    }
    return users;
}

// Create an event through the API, then publish it directly in the test DB
// (there is intentionally no publishing endpoint in the application).
async function createPublishedEvent(api, db, organizer, { capacity = 100, daysAhead = 30 } = {}) {
    const res = await api("POST", "/api/events", {
        token: organizer.token,
        body: {
            title: `Test Event ${unique()}`,
            description: "Integration test event",
            category: "Testing",
            date: new Date(Date.now() + daysAhead * 86400000).toISOString(),
            venue: { name: "Test Hall", address: "1 Test Street" },
            capacity
        }
    });
    if (res.status !== 201) throw new Error(`createEvent failed: ${res.status} ${JSON.stringify(res.data)}`);
    const eventId = res.data.event._id;
    await db.collection("events").updateOne(
        { _id: new mongoose.Types.ObjectId(eventId) },
        { $set: { status: "published" } }
    );
    return eventId;
}

async function createTicketType(api, organizer, eventId, { name, price = 100, quantity }) {
    const res = await api("POST", `/api/events/${eventId}/ticket-types`, {
        token: organizer.token,
        body: { name: name || `Type-${unique()}`, price, totalQuantity: quantity }
    });
    return res;
}

const oid = (v) => new mongoose.Types.ObjectId(v);

// Snapshot of the inventory state of a ticket type straight from the DB
async function inventory(db, ticketTypeId) {
    const tt = await db.collection("tickettypes").findOne({ _id: oid(ticketTypeId) });
    const tickets = await db.collection("tickets").find({ ticketType: oid(ticketTypeId) }).toArray();
    const bookings = await db.collection("bookings").find({ "items.ticketType": oid(ticketTypeId) }).toArray();
    return {
        total: tt.totalQuantity,
        available: tt.availableQuantity,
        sold: tt.soldQuantity,
        ticketsValid: tickets.filter(t => t.status === "valid").length,
        ticketsUsed: tickets.filter(t => t.status === "used").length,
        ticketsCancelled: tickets.filter(t => t.status === "cancelled").length,
        ticketsTotal: tickets.length,
        bookingsConfirmed: bookings.filter(b => b.status === "confirmed").length,
        bookingsCancelled: bookings.filter(b => b.status === "cancelled").length,
        bookingsTotal: bookings.length
    };
}

const countBy = (results, fn = r => r.status) =>
    results.reduce((m, r) => ((m[fn(r)] = (m[fn(r)] || 0) + 1), m), {});

module.exports = {
    PASSWORD, unique, startServer, makeApi, connectDb, register, registerMany,
    createPublishedEvent, createTicketType, oid, inventory, countBy, mongoose
};
