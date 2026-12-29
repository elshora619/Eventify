const express = require("express");
const cors = require("cors");

const { notFound, errorHandler } = require("./middleware/errorHandler");

// Import routes
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const flagRoutes = require("./routes/flagRoutes");
const organizerRoutes = require("./routes/organizerRoutes");

// Builds the Express app without connecting to MongoDB or listening,
// so tests can import it on its own. server.js does the startup.
const app = express();

// Global Middleware
app.use(cors());
app.use(express.json());

// Health check (used by CI and to verify deployments)
app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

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

module.exports = app;
