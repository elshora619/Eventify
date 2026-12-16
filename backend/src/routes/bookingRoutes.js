const express = require("express");

// Import booking controller functions
const {
    createBooking,
    getMyBookings,
    getBookingById,
    cancelBooking
} = require("../controllers/bookingController");

// Import authentication and authorization middleware
const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

// Create an Express router
const router = express.Router();

// ==========================================
// BOOKING ROUTES
// ==========================================

// POST /api/bookings
// Only authenticated attendees can create bookings
router.post(
    "/",
    protect,
    authorize("attendee"),
    createBooking
);
// Get all bookings belonging to the logged-in attendee
router.get(
    "/my-bookings",
    protect,
    authorize("attendee"),
    getMyBookings
);
// Get details of a specific booking
router.get(
    "/:id",
    protect,
    authorize("attendee"),
    getBookingById
);
// Cancel a booking
router.patch(
    "/:id/cancel",
    protect,
    authorize("attendee"),
    cancelBooking
);

// Export the router
module.exports = router;