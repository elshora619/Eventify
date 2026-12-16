
const dotenv = require("dotenv");

// Load environment variables FIRST
dotenv.config();

const express = require("express");
const cors = require("cors");

// Import database configuration
const connectDB = require("./config/database");
const validateEnv = require("./config/env");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// Import routes
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const flagRoutes = require("./routes/flagRoutes");
const organizerRoutes = require("./routes/organizerRoutes");

// Initialize Express
const app = express();

// Global Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/flags", flagRoutes);
app.use("/api/organizer", organizerRoutes);

// Test Route
app.get("/", (req, res) => {
    res.status(200).json({
        message: "Welcome to Eventify API!",
        status: "Running"
    });
});

// Unknown routes and unhandled errors (must come after all routes)
app.use(notFound);
app.use(errorHandler);

// Connect to MongoDB and start server
const startServer = async () => {
    try {
        // Refuse to start with missing or unusable configuration
        validateEnv();

        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
