const express = require("express");

const { getDashboard } = require("../controllers/organizerController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// GET /api/organizer/dashboard
// Only authenticated organizers can view their own statistics
router.get("/dashboard", protect, authorize("organizer"), getDashboard);

module.exports = router;
