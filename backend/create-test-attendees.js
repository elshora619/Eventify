
const fs = require("fs");

const API_URL = "http://localhost:5000/api/auth/register";
const TOTAL_USERS = 100;

async function main() {
    const tokens = [];
    const failed = [];

    console.log(`Creating ${TOTAL_USERS} test attendees...\n`);

    for (let i = 1; i <= TOTAL_USERS; i++) {
        const user = {
            name: `Concurrency Test Attendee ${i}`,
            email: `concurrency.attendee.${Date.now()}.${i}@eventify-test.com`,
            password: "TestAttendee123!"
        };

        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(user)
            });

            const data = await response.json();

            if (!response.ok) {
                failed.push({
                    attendee: i,
                    status: response.status,
                    message: data.message
                });

                console.log(`Failed to create attendee ${i}`);
                continue;
            }

            if (!data.token) {
                failed.push({
                    attendee: i,
                    message: "Registration succeeded but no JWT was returned"
                });

                continue;
            }

            tokens.push(data.token);

            console.log(`Created attendee ${i}/${TOTAL_USERS}`);

        } catch (error) {
            failed.push({
                attendee: i,
                message: error.message
            });
        }
    }

    fs.writeFileSync(
        "attendee-tokens.json",
        JSON.stringify(tokens, null, 2)
    );

    console.log("\n========== ACCOUNT CREATION RESULTS ==========");
    console.log(`Successfully created: ${tokens.length}`);
    console.log(`Failed: ${failed.length}`);

    if (failed.length > 0) {
        console.log("\nFailures:");
        console.log(failed);
    }

    if (tokens.length === TOTAL_USERS) {
        console.log("\nSUCCESS: All 100 attendee tokens saved.");
    } else {
        console.log("\nWARNING: You do not have all 100 tokens yet.");
    }
}

main();
