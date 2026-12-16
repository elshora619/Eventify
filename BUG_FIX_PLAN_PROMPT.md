## Initial Instructions — Repository Inspection

Before producing the audit:

1. Inspect the entire repository starting from its root directory.
2. Read the actual source files, models, controllers, routes, middleware, configuration, and test scripts.
3. Examine package.json files and installed dependencies.
4. Identify existing functionality before suggesting changes.
5. Do not rely exclusively on the project description below; verify everything against the actual code.
6. Do not modify any files or database records.
7. Do not assume that previous development notes describe the current state accurately.

If you cannot verify something through source-code inspection, mark it as requiring further investigation rather than assuming it is broken.

# Eventify — Full Project Audit & Bug-Fixing Plan (Planning Mode Only)

You are acting as a Senior MERN Stack Software Architect and Backend Engineer.

I want you to perform a comprehensive audit of my existing university project, **Eventify**, and produce a detailed plan to fix all existing bugs, identify potential issues, and improve the architecture without removing or breaking any existing functionality.

**IMPORTANT: YOU MUST NOT IMPLEMENT ANYTHING.**

You are operating in Planning Mode. Do not edit, create, delete, rename, or modify any project files. Do not implement fixes, refactor code, or make changes to the database. Your only task is to inspect the existing project, investigate problems, and produce a detailed implementation roadmap.

---

## 1. Project Overview

Eventify is a MERN Stack Event Ticketing Platform developed as a university project.

Technology stack:
- MongoDB Atlas — Database
- Express.js — Backend API
- React.js — Frontend
- Node.js — Runtime
- Mongoose — ODM
- JWT — Authentication
- bcrypt — Password hashing
- Google Gemini API — AI-powered comment summarization

The project must contain **two separate frontend applications**:

1. Organizer App
2. Attendee App

Both applications must communicate with the same backend and database, using role-based authentication and authorization.

This separation is a university assignment requirement. Do not suggest replacing the two applications with one application that simply switches interfaces based on the user's role.

The backend is already substantially implemented. Your objective is to audit the existing implementation rather than redesigning the entire project unnecessarily.

---

## 2. Functional Requirements

### Organizer App

Organizers should be able to:
- Register and log in.
- Create events.
- Edit and cancel their events.
- Define ticket types, prices, and quantities.
- View their events.
- View bookings and attendee lists.
- Check in attendees using their tickets/QR codes.
- Flag attendees for no-show behavior.

### Attendee App

Attendees should be able to:
- Register and log in.
- Browse available events.
- Search and filter events by category and date.
- View event details.
- Book tickets.
- Complete simulated checkout.
- View their bookings and tickets.
- Cancel bookings.
- Rate and comment on events.
- Flag organizers for misconduct.

### Additional Requirements

- Prevent ticket overselling, even when many users book simultaneously.
- Prevent ticket allocation from exceeding event capacity.
- Implement an AI feature that summarizes event comments using Google Gemini.
- Implement QR-code ticket check-in.
- Maintain appropriate authorization and data ownership rules.

Payments are simulated. Do not introduce a real payment gateway.

**Important restriction:** I explicitly do not want event publishing functionality implemented. Test events have been manually marked as `published` in MongoDB Atlas. Do not propose adding a publishing endpoint or workflow as a required fix.

---

## 3. Existing Implementation

Inspect the actual repository to determine what is currently implemented.

The backend has included the following components:

### Models
- User.js
- Event.js
- TicketType.js
- Booking.js
- Ticket.js
- Review.js
- Comment.js
- Flag.js

### Controllers
- authController.js
- eventController.js
- ticketController.js
- bookingController.js
- reviewController.js
- commentController.js
- aiController.js
- flagController.js

### Middleware and utilities
- Authentication middleware.
- Role-based authorization.
- JWT generation.
- MongoDB connection configuration.
- Gemini API configuration.

### Routes
- Authentication routes.
- Event routes.
- Booking routes.
- Ticket routes.
- Flag routes.

Do not assume that this list represents the current exact repository structure. Inspect the actual files and identify missing, duplicated, outdated, or inconsistent implementations.

---

## 4. Known Bugs and Problems to Investigate

These are issues encountered during development. Treat them as investigation targets, not automatically confirmed defects. Verify each against the actual code and database assumptions.

### A. Booking Concurrency / Ticket Overselling

This is one of the most important parts of the project.

The booking system currently uses:
- Mongoose sessions and transactions.
- Conditional inventory updates.
- Available and sold quantity counters.
- Ticket generation after successful booking.

However, we have not successfully completed the 100-user concurrency test.

We created:
- 100 separate attendee accounts.
- 100 unique JWT tokens.
- A dedicated test event.
- A ticket type containing exactly one available ticket.

The test script sends 100 simultaneous POST requests to:

`POST /api/bookings`

Expected result:
- Exactly one successful booking.
- 99 rejected requests.
- Exactly one ticket generated.
- `availableQuantity = 0`.
- `soldQuantity = 1`.

Actual result:
- 100 failed requests.
- All returned HTTP 404.
- Error: `Ticket type not found for this event`.

The ticket type document was initially linked to the wrong ObjectId. We corrected its `event` reference in MongoDB Atlas, but the same 404 error persisted.

The controller uses this query:

```javascript
const ticketType = await TicketType.findOne({
    _id: item.ticketType,
    event: eventId
}).session(session);
```

The TicketType schema uses ObjectId references for its event field.

Investigate:
- Whether the request payload is constructed correctly.
- Whether eventId and ticketType IDs reach the controller correctly.
- Whether the correct MongoDB database and collection are being queried.
- Whether the Mongoose model references the expected collection.
- Whether the event and ticket type records actually match.
- Whether transactions and sessions are being used correctly.
- Whether inventory updates are atomic.
- Whether transaction retries are handled safely.
- Whether duplicate ticket types in a booking are normalized correctly.
- Whether any concurrency scenario can result in overselling or inconsistent counters.

Do not simply remove the event condition from the query to make the error disappear. Find the actual cause.

The existing test script is `booking-concurrency.js`. The account-generation script is `create-test-attendees.js`.

### B. Event Capacity Allocation

We previously implemented capacity protection when organizers create ticket types.

The Event model includes:

`allocatedTicketQuantity`

The intention is to ensure:

`allocatedTicketQuantity <= capacity`

Ticket-type creation uses:
- MongoDB transactions.
- Conditional atomic event updates.
- `$inc` for allocated quantity.
- Capacity validation.

A separate script named `capacity-concurrency-test.js` was used to test simultaneous ticket-type allocation.

Previous test results:
- One concurrent allocation request succeeded.
- One failed because it exceeded the remaining event capacity.
- The event allocation counter remained consistent at 80.
- No unwanted ticket type was created.

Investigate:
- Whether all ticket-type creation and deletion/update paths maintain the counter.
- Whether cancellation or other event operations affect capacity correctly.
- Whether manual database changes can leave counters inconsistent.
- Whether the counter should be recalculated or validated.
- Whether transactions guarantee consistency under simultaneous allocation requests.

Do not remove the existing capacity protection.

### C. Booking Cancellation

Booking cancellation currently restores ticket inventory and updates ticket and booking statuses.

Investigate:
- Whether repeated cancellation is safely rejected.
- Whether two simultaneous cancellation requests could restore inventory twice.
- Whether cancellation and booking can race against each other.
- Whether the booking, ticket, and inventory changes remain atomic.
- Whether refunded and cancelled statuses are consistent with simulated payment behavior.

### D. Authentication and Authorization

Authentication is implemented using JWT and bcrypt.

Investigate:
- Password hashing and verification.
- JWT validation and expiration.
- Protected routes.
- Role-based authorization.
- Ownership checks for events and bookings.
- Whether attendees can access another attendee's bookings or tickets.
- Whether organizers can manage another organizer's events.
- Whether registration permits users to assign themselves the organizer role.

The last point is particularly important: registration previously accepted a role from the request body. Determine whether this creates a privilege-escalation vulnerability.

Recommend a secure solution without breaking legitimate organizer registration.

### E. Ticket Management and QR Check-in

The ticket system includes:
- TicketType model.
- Ticket model.
- Random QR token generation.
- My Tickets endpoint.
- Organizer check-in endpoint.
- Ticket status transitions.

Investigate:
- QR token security.
- Whether tokens are exposed only when appropriate.
- Whether cancelled tickets can be checked in.
- Whether used tickets can be checked in again.
- Whether simultaneous check-in requests can mark the same ticket as valid more than once.
- Whether ticket records always correspond to successful bookings.
- Whether ticket and booking status transitions remain consistent.

### F. Reviews and Comments

Implemented behavior:
- Attendees can review events.
- One review per attendee per event.
- Rating range is 1–5.
- Attendees must have used a ticket before reviewing or commenting.
- Comments are associated with events and attendees.

Investigate:
- Duplicate review protection.
- Validation and authorization.
- Database indexes.
- Race conditions when submitting duplicate reviews.
- Whether cancelled or unused tickets can leave inappropriate review permissions.
- Whether comments are correctly associated with attendees and events.

### G. Flagging System

The flagging system was recently implemented and tested.

Supported scenarios:
- Attendee flags organizer for event cancellation without notice.
- Attendee flags organizer for event misrepresentation.
- Organizer flags attendee for no-show behavior.

The Flag model contains:
- reporter
- reportedUser
- event
- reason
- description
- status

Flag statuses include pending, reviewed, resolved, and rejected.

Tests already performed:
- Attendee successfully flagged the event organizer.
- Attendee was prevented from flagging an unrelated user.
- Invalid attendee flag reasons were rejected.
- Users were prevented from flagging the same user type.
- Missing authentication tokens were rejected.
- An attendee could retrieve their submitted flags.

Investigate:
- All role and ownership validations.
- Whether reporters can flag themselves.
- Whether duplicate or abusive submissions are possible.
- Whether flag records can be accessed by unauthorized users.
- Whether the implementation matches the assignment requirements.

Do not invent an elaborate moderation or admin system as a required feature unless the existing specification or code establishes that requirement.

### H. AI Comment Summarization

The AI feature uses Google Gemini through `@google/genai`.

The feature:
- Retrieves event comments.
- Sends them to Gemini.
- Returns an AI-generated summary.
- Is restricted to the event organizer.

Previously tested:
- Valid organizer request succeeded.
- Attendee request returned 403.
- An event without comments returned 400.
- Invalid event ID returned 400.

Investigate:
- API error handling.
- Input construction and prompt safety.
- Whether only the correct event's comments are included.
- Whether the organizer ownership check is reliable.
- Whether Gemini configuration is secure.
- Whether API failures affect other backend functionality.

Do not spend excessive effort implementing rate limiting unless it is necessary to fix a demonstrated problem.

---

## 5. Database Consistency Audit

Inspect all Mongoose models, relationships, indexes, validations, and references.

Pay particular attention to:

- User → Event relationships.
- Event → TicketType relationships.
- Booking → Ticket relationships.
- Booking → Attendee relationships.
- Ticket → Event relationships.
- Review and Comment relationships.
- Flag relationships.

Check for:
- Missing indexes.
- Incorrect indexes.
- Missing unique constraints.
- Inconsistent ObjectId references.
- Missing validation.
- Invalid status transitions.
- Denormalized counters that can become inconsistent.
- Orphaned records.
- Missing transaction boundaries.

Preserve the current data model where possible. Recommend schema changes only when justified.

---

## 6. API Audit

Inspect every route and controller.

Verify:
- Correct HTTP methods.
- Consistent response formats.
- Appropriate HTTP status codes.
- Request validation.
- Error handling.
- Authentication.
- Authorization.
- Ownership checks.
- Pagination where appropriate.
- Protection against invalid IDs and malformed input.

Identify:
- Duplicate endpoints.
- Unused controllers.
- Missing routes.
- Incorrect middleware ordering.
- Inconsistent API behavior.
- Missing error handling.
- Security vulnerabilities.

---

## 7. Testing Strategy

Create a testing roadmap that covers:

1. Unit testing.
2. Integration testing.
3. Authentication and authorization testing.
4. Database consistency testing.
5. Booking concurrency testing.
6. Capacity concurrency testing.
7. Booking cancellation testing.
8. QR check-in testing.
9. Review and comment testing.
10. Flagging testing.
11. Gemini AI testing.
12. End-to-end testing for both frontend applications.

For concurrency testing, specify exactly how to verify:
- 100 users competing for one ticket.
- Multiple users competing for limited inventory.
- Multiple organizers allocating ticket quantities simultaneously.
- Concurrent booking and cancellation.
- Concurrent check-in attempts.

Include the expected database state after every important test.

Do not claim a race condition is fixed until a reproducible test demonstrates it.

---

## 8. Frontend Readiness

The project must ultimately have two separate React applications:

- Organizer App.
- Attendee App.

Inspect the repository to determine the frontend's current state.

Do not implement frontend functionality.

Instead, identify backend changes that might be necessary to support both applications cleanly.

Preserve the shared backend and role-based API architecture.

---

## 9. Project Preservation Rules

These rules are mandatory:

1. Preserve all existing functionality.
2. Do not remove implemented features simply to make the code easier.
3. Do not replace working functionality with simplified alternatives.
4. Do not remove transactions or atomic inventory updates without a technically justified alternative.
5. Do not remove the AI feature.
6. Do not remove QR-code check-in.
7. Do not remove flagging.
8. Do not combine the two required frontend applications.
9. Do not implement event publishing functionality.
10. Do not introduce real payment processing.
11. Avoid unnecessary architectural rewrites.
12. Prefer minimal, targeted fixes that maintain backward compatibility.

If you discover that an existing feature is incorrectly implemented, explain the problem and propose the smallest safe correction.

---

## 10. Required Deliverable: Comprehensive Implementation Plan

After inspecting the project, produce a structured report with these sections:

### Part 1 — Project Assessment
- Current architecture.
- Existing functionality.
- Missing functionality.
- Overall code quality assessment.

### Part 2 — Bug and Risk Inventory

Create a table with:

| ID | Issue | Location | Severity | Status | Evidence |
|---|---|---|---|---|---|

Classify issues as:
- Confirmed bug.
- Suspected bug requiring reproduction.
- Security vulnerability.
- Data consistency risk.
- Missing feature.
- Improvement opportunity.

Do not label something a confirmed bug without evidence.

### Part 3 — Root Cause Analysis

For each confirmed issue:
- Explain what is happening.
- Identify the actual root cause.
- Identify the affected files and functions.
- Explain why the current implementation fails.
- Explain what could happen if it remains unfixed.

### Part 4 — Proposed Fixes

For each issue:
- Proposed solution.
- Files that would need modification.
- Exact functions or components affected.
- Potential side effects.
- Backward compatibility considerations.
- Tests needed to verify the fix.

### Part 5 — Prioritized Implementation Roadmap

Divide the work into phases:

**Phase 1: Critical Bugs**
- Booking lookup failure.
- Booking and inventory correctness.
- Capacity consistency.
- Other confirmed critical problems.

**Phase 2: Security and Authorization**
- Authentication.
- Role assignment.
- Ownership.
- API security.

**Phase 3: Business Logic**
- Cancellation.
- Ticket management.
- QR check-in.
- Reviews.
- Comments.
- Flagging.

**Phase 4: AI and Integration**
- Gemini feature.
- API integration.
- Error handling.

**Phase 5: Testing and Validation**
- Unit tests.
- Integration tests.
- Concurrency tests.
- End-to-end tests.

**Phase 6: Frontend Readiness and Documentation**
- Organizer App.
- Attendee App.
- API documentation.
- Database schema diagram.
- Final project verification.

Adjust the phases according to what you actually discover. Do not invent work that has already been completed.

### Part 6 — Task-by-Task Execution Plan

Break each phase into small, ordered tasks.

For every task, specify:
- Task ID.
- Objective.
- Exact files involved.
- Dependencies.
- Expected changes.
- Acceptance criteria.
- Test procedure.

The tasks should be small enough to implement and verify individually.

### Part 7 — Final Recommendations

Identify:
- The most dangerous bugs.
- The first three tasks that should be implemented.
- Any architectural decisions that must be resolved before implementation.
- Any existing functionality that must receive regression tests.

---

## 11. Final Instructions

Be thorough and inspect the actual source code rather than relying only on this description.

Do not assume that a previous test passed merely because it was attempted.

Distinguish between:
- Features already implemented and verified.
- Features implemented but not fully tested.
- Features that are partially implemented.
- Features that are missing.
- Problems that are confirmed.
- Problems that still require investigation.

If a problem depends on database contents, configuration, or runtime behavior that you cannot inspect, explicitly state what evidence is missing and how it should be collected.

Do not expose secrets from `.env` or other configuration files in your report.

**MOST IMPORTANT: DO NOT MODIFY ANYTHING. DO NOT IMPLEMENT FIXES. DO NOT EXECUTE A REFACTOR. DO NOT WRITE CODE INTO THE PROJECT.**

I only want a comprehensive, evidence-based plan that I can review and approve before implementation begins.

Your final response must be the audit report and the prioritized implementation plan only.