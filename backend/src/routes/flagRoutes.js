const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    createFlag,
    getMyFlags
} = require("../controllers/flagController");

// Submit a flag.
router.post("/", protect, createFlag);

// Get my submitted flags.
router.get("/my-flags", protect, getMyFlags);

module.exports = router;