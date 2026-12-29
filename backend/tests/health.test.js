// Needs no database: this is the test that runs in CI (npm run test:ci).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");

let server, base;

before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise(resolve => server.close(resolve)));

test("GET /api/health returns ok", async () => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 500); // broken on purpose (Lab 10, task 6)
    assert.deepEqual(await res.json(), { status: "ok" });
});
