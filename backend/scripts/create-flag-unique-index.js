/*
 * Creates the unique index that makes duplicate flags impossible even for
 * simultaneous requests. DO NOT RUN WITHOUT THE PROJECT OWNER'S APPROVAL.
 *
 *   node scripts/create-flag-unique-index.js            dry run (read-only)
 *   node scripts/create-flag-unique-index.js --apply    creates the index
 *
 * The dry run lists duplicate flags that would block the index.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");

const KEY = { reporter: 1, reportedUser: 1, event: 1, reason: 1 };
const INDEX_NAME = "reporter_1_reportedUser_1_event_1_reason_1";

async function main() {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
    const flags = mongoose.connection.db.collection("flags");

    const indexes = await flags.indexes().catch(() => []);
    const existing = indexes.find(
        i => JSON.stringify(i.key) === JSON.stringify(KEY)
    );
    const nameClash = indexes.find(
        i => i.name === INDEX_NAME && JSON.stringify(i.key) !== JSON.stringify(KEY)
    );
    const dups = await flags.aggregate([
        { $group: { _id: { reporter: "$reporter", reportedUser: "$reportedUser", event: "$event", reason: "$reason" }, ids: { $push: "$_id" }, n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } }
    ]).toArray();

    console.log(`Database: ${mongoose.connection.name}`);
    console.log("Existing flag indexes:");
    indexes.forEach(i => console.log(`  - ${i.name} ${JSON.stringify(i.key)}${i.unique ? " (unique)" : ""}`));
    console.log(`Target index already present: ${existing ? `yes${existing.unique ? " (unique)" : " (NOT unique)"}` : "no"}`);
    console.log(`Total flags: ${await flags.countDocuments()}`);
    console.log(`Duplicate flag groups blocking the index: ${dups.length}`);
    dups.forEach(d => console.log("  - flag ids:", d.ids.map(String).join(", ")));

    if (!process.argv.includes("--apply")) {
        console.log("\nDry run only. Nothing was changed.");
    } else if (nameClash) {
        console.log(`\nAn index named ${INDEX_NAME} already exists with a different key. Not touching it.`);
        process.exitCode = 1;
    } else if (existing && existing.unique) {
        console.log("\nNothing to do.");
    } else if (dups.length) {
        console.log("\nRefusing to create the index while duplicates exist.");
        process.exitCode = 1;
    } else {
        await flags.createIndex(KEY, { unique: true, name: INDEX_NAME });
        console.log("\nUnique index created.");
    }
    await mongoose.disconnect();
}
main().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
