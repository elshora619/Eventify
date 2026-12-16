const express = require("express");

// Import authentication controller functions
const { registerUser, loginUser } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
// Create an Express router
const router = express.Router();

// POST /api/auth/register
router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protect, (req, res) => {
    res.status(200).json({
        message: "User authenticated successfully",
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            roles: req.user.roles
        }
    });
});
// Export the router
module.exports = router;