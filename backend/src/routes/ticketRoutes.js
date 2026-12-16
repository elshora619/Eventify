
const express = require("express");

// Import ticket controller functions
const {
    getMyTickets,
    checkInTicket
} = require("../controllers/ticketController");

// Import authentication and authorization middleware
const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

// Create an Express router
const router = express.Router();

// Get all tickets belonging to the logged-in attendee
router.get(
    "/my-tickets",
    protect,
    authorize("attendee"),
    getMyTickets
);
// Organizer checks in an attendee using their QR token
router.post(
    "/check-in",
    protect,
    authorize("organizer"),
    checkInTicket
);

module.exports = router;
