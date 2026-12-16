const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");

let server, api, db, organizer, tag;
const DAY = 86400000;
const ids = {};

// Inserts an event straight into the test DB so that status, date and
// text are fully controlled.
async function insertEvent(key, { title, description, category, daysAhead, status = "published" }) {
    const res = await db.collection("events").insertOne({
        organizer: h.oid(organizer.id),
        title,
        description,
        category,
        date: new Date(Date.now() + daysAhead * DAY),
        venue: { name: "Hall", address: "1 Street" },
        image: null,
        capacity: 10,
        status,
        allocatedTicketQuantity: 0,
        createdAt: new Date(),
        updatedAt: new Date()
    });
    ids[key] = res.insertedId.toString();
}

const list = (qs) => api("GET", `/api/events${qs ? "?" + qs : ""}`);
const titles = (res) => res.data.events.map(e => e.title);

before(async () => {
    server = await h.startServer({ port: 5619 });
    api = h.makeApi(server.base);
    db = await h.connectDb();
    organizer = await h.register(api, "organizer", "searchorg");
    tag = h.unique().replace(/[^a-z0-9]/gi, "").slice(0, 8);

    const cat = `Music${tag}`;
    await insertEvent("rock", { title: `Rock Concert ${tag}`, description: "Loud guitars", category: cat, daysAhead: 10 });
    await insertEvent("jazz", { title: `Jazz Night ${tag}`, description: `Smooth CONCERT vibes`, category: cat, daysAhead: 20 });
    await insertEvent("tech", { title: `Tech Summit ${tag}`, description: "Talks about code", category: `Tech${tag}`, daysAhead: 30 });
    await insertEvent("late", { title: `Late Festival ${tag}`, description: "Far away", category: cat, daysAhead: 400 });
    await insertEvent("draft", { title: `Draft Concert ${tag}`, description: "x", category: cat, daysAhead: 12, status: "draft" });
    await insertEvent("cancelled", { title: `Cancelled Concert ${tag}`, description: "x", category: cat, daysAhead: 12, status: "cancelled" });
    await insertEvent("completed", { title: `Completed Concert ${tag}`, description: "x", category: cat, daysAhead: 12, status: "completed" });
    await insertEvent("past", { title: `Past Concert ${tag}`, description: "x", category: cat, daysAhead: -5 });
    await insertEvent("special", { title: `Special (50%) [A+B] ${tag}`, description: "regex chars .*", category: `Odd${tag}`, daysAhead: 40 });
});
after(async () => { server.stop(); await h.mongoose.disconnect(); });

test("no query parameters: same behaviour as before (every published upcoming event, date order, no pagination)", async () => {
    const res = await list("");
    assert.equal(res.status, 200);
    const expected = await db.collection("events").countDocuments({ status: "published", date: { $gte: new Date() } });
    assert.equal(res.data.events.length, expected);
    assert.equal(res.data.count, expected);
    const dates = res.data.events.map(e => new Date(e.date).getTime());
    assert.deepEqual(dates, [...dates].sort((a, b) => a - b));
    assert.ok(res.data.events.every(e => e.status === "published" && new Date(e.date) >= new Date()));
    assert.ok(res.data.events[0].organizer.name, "organizer name is populated");
    assert.equal(res.data.pagination.totalEvents, expected);
    assert.equal(res.data.pagination.currentPage, 1);
    assert.equal(res.data.pagination.hasNextPage, false);
});

test("draft, cancelled, completed and past events never appear, even when searched for directly", async () => {
    const res = await list(`q=Concert&category=Music${tag}`);
    assert.equal(res.status, 200);
    assert.deepEqual(titles(res), [`Rock Concert ${tag}`, `Jazz Night ${tag}`]);
    const all = (await list(`q=${tag}`)).data.events.map(e => e._id);
    for (const key of ["draft", "cancelled", "completed", "past"]) {
        assert.ok(!all.includes(ids[key]), `${key} must be hidden`);
    }
});

test("search matches the title", async () => {
    assert.deepEqual(titles(await list(`q=Rock+Concert+${tag}`)), [`Rock Concert ${tag}`]);
});

test("search matches the description", async () => {
    assert.deepEqual(titles(await list(`q=${encodeURIComponent("talks about code")}&category=Tech${tag}`)), [`Tech Summit ${tag}`]);
});

test("search is case-insensitive", async () => {
    const lower = await list(`q=${`rock concert ${tag}`.toLowerCase()}`);
    const upper = await list(`q=${`ROCK CONCERT ${tag}`.toUpperCase()}`);
    assert.deepEqual(titles(lower), [`Rock Concert ${tag}`]);
    assert.deepEqual(titles(upper), [`Rock Concert ${tag}`]);
});

test("regular-expression characters in the search text are treated literally", async () => {
    assert.deepEqual(titles(await list(`q=${encodeURIComponent(`(50%) [A+B] ${tag}`)}`)), [`Special (50%) [A+B] ${tag}`]);
    const res = await list(`q=${encodeURIComponent(".*")}&category=Odd${tag}`);
    assert.equal(res.status, 200);
    assert.deepEqual(titles(res), [`Special (50%) [A+B] ${tag}`], "matches the literal '.*' in the description only");
    assert.equal((await list(`q=${encodeURIComponent("(")}`)).status, 200, "an unbalanced bracket cannot crash the query");
});

test("category filter (case-insensitive, exact)", async () => {
    assert.deepEqual(titles(await list(`category=Tech${tag}`)), [`Tech Summit ${tag}`]);
    assert.deepEqual(titles(await list(`category=${`tech${tag}`.toLowerCase()}`)), [`Tech Summit ${tag}`]);
    assert.equal((await list(`category=Tec`)).data.events.filter(e => e.title.includes(tag)).length, 0, "no partial category match");
});

test("from filter", async () => {
    const from = new Date(Date.now() + 25 * DAY).toISOString().slice(0, 10);
    const res = await list(`q=${tag}&from=${from}`);
    assert.deepEqual(titles(res), [`Tech Summit ${tag}`, `Special (50%) [A+B] ${tag}`, `Late Festival ${tag}`]);
});

test("a 'from' date in the past never reaches into the past", async () => {
    const res = await list(`q=${tag}&from=2000-01-01`);
    assert.ok(!titles(res).includes(`Past Concert ${tag}`));
    assert.equal(res.data.events.length, 5);
});

test("to filter (a date-only value includes the whole day)", async () => {
    const day = new Date(Date.now() + 20 * DAY).toISOString().slice(0, 10);
    const res = await list(`q=${tag}&to=${day}`);
    assert.deepEqual(titles(res), [`Rock Concert ${tag}`, `Jazz Night ${tag}`]);
    const dayBefore = new Date(Date.now() + 15 * DAY).toISOString().slice(0, 10);
    assert.deepEqual(titles(await list(`q=${tag}&to=${dayBefore}`)), [`Rock Concert ${tag}`]);
});

test("combined filters", async () => {
    const from = new Date(Date.now() + 15 * DAY).toISOString().slice(0, 10);
    const to = new Date(Date.now() + 35 * DAY).toISOString().slice(0, 10);
    const res = await list(`q=${tag}&category=Music${tag}&from=${from}&to=${to}`);
    assert.deepEqual(titles(res), [`Jazz Night ${tag}`]);
});

test("pagination: first page, next pages, last partial page, beyond the end", async () => {
    const p1 = await list(`q=${tag}&page=1&limit=2`);
    assert.deepEqual(titles(p1), [`Rock Concert ${tag}`, `Jazz Night ${tag}`]);
    assert.deepEqual(p1.data.pagination, {
        currentPage: 1, limit: 2, totalEvents: 5, totalPages: 3, hasNextPage: true, hasPreviousPage: false
    });
    const p2 = await list(`q=${tag}&page=2&limit=2`);
    assert.deepEqual(titles(p2), [`Tech Summit ${tag}`, `Special (50%) [A+B] ${tag}`]);
    assert.equal(p2.data.pagination.hasNextPage, true);
    assert.equal(p2.data.pagination.hasPreviousPage, true);
    const p3 = await list(`q=${tag}&page=3&limit=2`);
    assert.deepEqual(titles(p3), [`Late Festival ${tag}`]);
    assert.equal(p3.data.pagination.hasNextPage, false);
    const p4 = await list(`q=${tag}&page=4&limit=2`);
    assert.equal(p4.status, 200);
    assert.deepEqual(p4.data.events, []);
    assert.equal(p4.data.pagination.totalEvents, 5);
    assert.equal(p4.data.pagination.hasNextPage, false);
});

test("pagination with only a page or only a limit uses the default of 12 / page 1", async () => {
    const onlyLimit = await list(`q=${tag}&limit=3`);
    assert.equal(onlyLimit.data.events.length, 3);
    assert.equal(onlyLimit.data.pagination.currentPage, 1);
    const onlyPage = await list(`q=${tag}&page=1`);
    assert.equal(onlyPage.data.pagination.limit, 12);
    assert.equal(onlyPage.data.events.length, 5);
});

test("empty results", async () => {
    const res = await list(`q=${"nothing-matches-" + tag}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.events, []);
    assert.equal(res.data.count, 0);
    assert.deepEqual(res.data.pagination, {
        currentPage: 1, limit: 1, totalEvents: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false
    });
});

test("invalid dates, ranges, page and limit values are rejected with 400", async () => {
    const bad = [
        "from=not-a-date", "to=2027-13-45", "from=2027-12-31&to=2027-01-01",
        "page=0", "page=-1", "page=abc", "page=1.5", "page=1e3", "page=",
        "limit=0", "limit=-5", "limit=abc", "limit=2.5", "limit=51", "limit=1000",
        `q=${"x".repeat(101)}`,
        "page=1&page=2", "q=a&q=b", "category=a&category=b"
    ];
    for (const qs of bad) {
        const res = await list(qs);
        assert.equal(res.status, 400, `${qs} -> ${res.status} ${JSON.stringify(res.data).slice(0, 120)}`);
        assert.equal(typeof res.data.message, "string");
    }
});

test("operator-style parameters (q[$ne]=x) cannot inject query operators: they are ignored", async () => {
    const plain = await list("");
    for (const qs of ["q[$ne]=x", "category[$ne]=x", "limit[$gt]=1", "page[$gt]=0"]) {
        const res = await list(qs);
        assert.equal(res.status, 200, qs);
        assert.equal(res.data.pagination.totalEvents, plain.data.pagination.totalEvents, qs);
    }
});

test("maximum page size: 50 is accepted, 51 is rejected", async () => {
    const ok = await list("limit=50");
    assert.equal(ok.status, 200);
    assert.ok(ok.data.events.length <= 50);
    assert.equal(ok.data.pagination.limit, 50);
    assert.equal((await list("limit=51")).status, 400);
});
