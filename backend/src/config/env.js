const jwt = require("jsonwebtoken");

// Verifies the configuration the API cannot work without.
// Only variable NAMES are reported, never their values.
const validateEnv = () => {
    const missing = ["MONGO_URI", "JWT_SECRET", "JWT_EXPIRES_IN"].filter(
        name => !process.env[name] || !process.env[name].trim()
    );

    if (missing.length > 0) {
        throw new Error(
            `Missing required environment variables: ${missing.join(", ")}`
        );
    }

    // Make sure the token settings are usable (e.g. a valid expiry format)
    try {
        jwt.sign({ check: true }, process.env.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN
        });
    } catch (error) {
        throw new Error(
            `Invalid JWT configuration (check JWT_SECRET / JWT_EXPIRES_IN): ${error.message}`
        );
    }

    // The AI feature is optional: other routes must work without it
    if (!process.env.GEMINI_API_KEY) {
        console.warn(
            "GEMINI_API_KEY is not set: the AI summary endpoint will be unavailable."
        );
    }
};

module.exports = validateEnv;
