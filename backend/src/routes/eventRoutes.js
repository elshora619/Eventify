
const express = require("express");

// Import event controller functions
const {
    createEvent,
    getAllEvents,
    getEventById,
    getMyEvents,
    updateEvent,
    cancelEvent
} = require("../controllers/eventController");

// Import ticket controller functions
const {
    createTicketType,
    getEventTicketTypes,
    getAvailableTicketTypes,
    getEventAttendees
} = require("../controllers/ticketController");

// Import authentication and authorization middleware
const {
    protect,
    authorize
} = require("../middleware/authMiddleware");
const {
    createReview,
    getEventReviews
} = require("../controllers/reviewController");
const {
    createComment,
    getEventComments
} = require("../controllers/commentController");
const {
    summarizeEventComments
} = require("../controllers/aiController");

// Create an Express router
const router = express.Router();

// ==========================================
// EVENT ROUTES
// ==========================================

// POST /api/events
// Only authenticated organizers can create events
router.post(
    "/",
    protect,
    authorize("organizer"),
    createEvent
);

// GET /api/events
// Public route: Retrieve all published events
router.get("/", getAllEvents);

// GET /api/events/my-events
// Only authenticated organizers can view their own events
router.get(
    "/my-events",
    protect,
    authorize("organizer"),
    getMyEvents
);

// GET /api/events/:id
// Public route: Retrieve a single published event
router.get("/:id", getEventById);

// PUT /api/events/:id
// Only the event owner (Organizer) can update it
router.put(
    "/:id",
    protect,
    authorize("organizer"),
    updateEvent
);

// PATCH /api/events/:id/cancel
// Only the event's organizer can cancel it
router.patch(
    "/:id/cancel",
    protect,
    authorize("organizer"),
    cancelEvent
);

// ==========================================
// TICKET TYPE ROUTES
// ==========================================

// POST /api/events/:eventId/ticket-types
// Only the event's organizer can create ticket types
router.post(
    "/:eventId/ticket-types",
    protect,
    authorize("organizer"),
    createTicketType
);

// GET /api/events/:eventId/ticket-types
// Only the event's organizer can view ticket types
router.get(
    "/:eventId/ticket-types",
    protect,
    authorize("organizer"),
    getEventTicketTypes
);
// GET /api/events/:eventId/available-ticket-types
// Public route: Attendees can view available tickets
router.get(
    "/:eventId/available-ticket-types",
    getAvailableTicketTypes
);

// Get the attendee list for an event
router.get(
    "/:eventId/attendees",
    protect,
    authorize("organizer"),
    getEventAttendees
);
// ==========================================
// REVIEW ROUTES
// ==========================================

// POST /api/events/:eventId/reviews
// Only authenticated attendees can rate events
router.post(
    "/:eventId/reviews",
    protect,
    authorize("attendee"),
    createReview
);

// GET /api/events/:eventId/reviews
// Public route: Anyone can view event reviews
router.get(
    "/:eventId/reviews",
    getEventReviews
);
// ==========================================
// COMMENT ROUTES
// ==========================================

// POST /api/events/:eventId/comments
// Only authenticated attendees can comment
router.post(
    "/:eventId/comments",
    protect,
    authorize("attendee"),
    createComment
);

// GET /api/events/:eventId/comments
// Public route: Anyone can view event comments
router.get(
    "/:eventId/comments",
    getEventComments
);
// ==========================================
// AI COMMENT SUMMARY ROUTES
// ==========================================

// GET /api/events/:eventId/ai-summary
// Only the event's organizer can generate a summary
router.post(
    "/:eventId/ai-summary",
    protect,
    authorize("organizer"),
    summarizeEventComments
);
// Export the router
module.exports = router;
