const dotenv = require("dotenv");

// Load environment variables FIRST
dotenv.config();

const app = require("./app");
const connectDB = require("./config/database");
const validateEnv = require("./config/env");

// Connect to MongoDB and start server
const startServer = async () => {
    try {
        // Refuse to start with missing or unusable configuration
        validateEnv();

        await connectDB();

        const PORT = process.env.PORT || 5000;

        // 0.0.0.0 makes the server reachable from outside a container
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
