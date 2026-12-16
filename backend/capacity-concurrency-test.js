
// Can be overridden: EVENT_ID=<id> node capacity-concurrency-test.js
const EVENT_ID = process.env.EVENT_ID || "6b1339a4225908c051b3e1fb";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:5000";

const organizerToken = process.env.ORGANIZER_TOKEN;

if (!organizerToken) {
    console.error("Please provide ORGANIZER_TOKEN first.");
    process.exit(1);
}

async function createTicketType(name, quantity) {
    const response = await fetch(
        `${BASE_URL}/api/events/${EVENT_ID}/ticket-types`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${organizerToken}`
            },
            body: JSON.stringify({
                name,
                price: 250,
                totalQuantity: quantity
            })
        }
    );

    const data = await response.json();

    return {
        name,
        requestedQuantity: quantity,
        statusCode: response.status,
        response: data
    };
}

async function runTest() {
    console.log("Starting concurrent capacity test...\n");

    console.log("Request A: 30 tickets");
    console.log("Request B: 20 tickets");
    console.log("Available capacity: 40\n");

    // Send both requests simultaneously
    const results = await Promise.all([
        createTicketType(`Concurrent-A-${Date.now()}`, 30),
        createTicketType(`Concurrent-B-${Date.now()}`, 20)
    ]);

    console.log("========== RESULTS ==========\n");

    results.forEach((result, index) => {
        console.log(`Request ${index === 0 ? "A" : "B"}:`);
        console.log("Requested:", result.requestedQuantity);
        console.log("HTTP Status:", result.statusCode);
        console.log("Response:", result.response);
        console.log("-----------------------------");
    });

    const successfulRequests = results.filter(
        result => result.statusCode === 201
    );

    const failedRequests = results.filter(
        result => result.statusCode !== 201
    );

    console.log("\n========== SUMMARY ==========\n");

    console.log("Successful requests:", successfulRequests.length);
    console.log("Failed requests:", failedRequests.length);

    if (
        successfulRequests.length === 1 &&
        failedRequests.length === 1
    ) {
        console.log("\nPASS: Only one request succeeded.");
    } else {
        console.log("\nCHECK REQUIRED: Unexpected result.");
    }
}

runTest().catch(error => {
    console.error("Test failed:", error);
    process.exit(1);
});
