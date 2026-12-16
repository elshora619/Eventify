
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.API_BASE_URL || "http://localhost:5000";
const API_URL = `${BASE_URL}/api/bookings`;

// Configure these before running the test.
const EVENT_ID = process.env.EVENT_ID;
const TICKET_TYPE_ID = process.env.TICKET_TYPE_ID;

const TOKENS_FILE = path.join(__dirname, "attendee-tokens.json");

async function main() {
    try {
        if (!EVENT_ID || !TICKET_TYPE_ID) {
            throw new Error(
                "Please set EVENT_ID and TICKET_TYPE_ID environment variables."
            );
        }

        if (!fs.existsSync(TOKENS_FILE)) {
            throw new Error("attendee-tokens.json was not found.");
        }

        const tokens = JSON.parse(
            fs.readFileSync(TOKENS_FILE, "utf8")
        );

        if (!Array.isArray(tokens) || tokens.length !== 100) {
            throw new Error("The token file must contain exactly 100 tokens.");
        }

        if (tokens.some(token => typeof token !== "string" || !token.trim())) {
            throw new Error("Every token must be a non-empty string.");
        }

        if (new Set(tokens).size !== 100) {
            throw new Error("All 100 tokens must be unique.");
        }

        // Preflight: make sure the fixture is what the test assumes. This
        // uses the same ObjectId lookup as the booking endpoint, so a wrong
        // ID or a mistyped reference is reported here instead of as 100 404s.
        const preflight = await fetch(
            `${BASE_URL}/api/events/${EVENT_ID}/available-ticket-types`
        );
        const preflightData = await preflight.json().catch(() => ({}));

        if (!preflight.ok) {
            throw new Error(
                `Preflight failed (HTTP ${preflight.status}): ${preflightData.message}. ` +
                "Check EVENT_ID, and that the event is published and in the future."
            );
        }

        const fixtureTicketType = (preflightData.ticketTypes || []).find(
            ticketType => ticketType._id === TICKET_TYPE_ID
        );

        if (!fixtureTicketType) {
            throw new Error(
                "Preflight failed: TICKET_TYPE_ID is not an available ticket type of EVENT_ID. " +
                "Run: node scripts/diagnose-booking-fixture.js"
            );
        }

        if (fixtureTicketType.availableQuantity !== 1) {
            throw new Error(
                `Preflight failed: the ticket type has ${fixtureTicketType.availableQuantity} ` +
                "tickets available, this test expects exactly 1. Create a fresh fixture."
            );
        }

        console.log("Preflight OK: ticket type found with exactly 1 ticket available.");

        console.log("Starting booking concurrency test...");
        console.log("Simulated attendees: 100");
        console.log("Tickets requested: 100");
        console.log("Available tickets should be exactly: 1");
        console.log("----------------------------------------");

        const startTime = Date.now();

        // Start all 100 requests concurrently.
        const results = await Promise.all(
            tokens.map(async (token, index) => {
                try {
                    const response = await fetch(API_URL, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            eventId: EVENT_ID,
                            items: [
                                {
                                    ticketType: TICKET_TYPE_ID,
                                    quantity: 1
                                }
                            ]
                        })
                    });

                    const responseText = await response.text();

                    let data;
                    try {
                        data = JSON.parse(responseText);
                    } catch {
                        data = { message: responseText };
                    }

                    return {
                        attendee: index + 1,
                        status: response.status,
                        success: response.ok,
                        bookingId: data.booking?._id || null,
                        ticketCount: Array.isArray(data.tickets)
                            ? data.tickets.length
                            : 0,
                        message: data.message || "No message"
                    };

                } catch (error) {
                    return {
                        attendee: index + 1,
                        status: "NETWORK_ERROR",
                        success: false,
                        message: error.message
                    };
                }
            })
        );

        const duration = Date.now() - startTime;

        const successful = results.filter(result => result.success);
        const failed = results.filter(result => !result.success);

        const statusCounts = {};
        for (const result of results) {
            statusCounts[result.status] =
                (statusCounts[result.status] || 0) + 1;
        }

        console.log("\n========== TEST RESULTS ==========");
        console.log(`Total requests: ${results.length}`);
        console.log(`Successful bookings: ${successful.length}`);
        console.log(`Failed requests: ${failed.length}`);
        console.log(`Execution time: ${duration} ms`);

        console.log("\nHTTP status breakdown:");
        for (const [status, count] of Object.entries(statusCounts)) {
            console.log(`${status}: ${count}`);
        }

        console.log("\nSuccessful booking details:");
        for (const result of successful) {
            console.log({
                attendee: result.attendee,
                bookingId: result.bookingId,
                ticketCount: result.ticketCount
            });
        }

        console.log("\nFailed request examples:");
        for (const result of failed.slice(0, 10)) {
            console.log({
                attendee: result.attendee,
                status: result.status,
                message: result.message
            });
        }

        const totalTicketsCreated = successful.reduce(
            (sum, result) => sum + result.ticketCount,
            0
        );

        console.log("\n========== FINAL VERDICT ==========");

        if (
            successful.length === 1 &&
            failed.length === 99 &&
            totalTicketsCreated === 1
        ) {
            console.log("PASS: Exactly one attendee booked the last ticket.");
        } else {
            console.log("REVIEW REQUIRED: Results differ from expectations.");
        }

        console.log(`Tickets returned by successful bookings: ${totalTicketsCreated}`);
        console.log("Now verify the database: node scripts/verify-consistency.js --event " + EVENT_ID);

        // Save detailed results for later inspection.
        fs.writeFileSync(
            path.join(__dirname, "booking-concurrency-results.json"),
            JSON.stringify(results, null, 2)
        );

        console.log("\nDetailed results saved to booking-concurrency-results.json");

    } catch (error) {
        console.error("\nTEST SETUP ERROR:", error.message);
        process.exitCode = 1;
    }
}

main();
