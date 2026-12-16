const jwt = require("jsonwebtoken");

// Generate a JWT for an authenticated user
const generateToken = (userId) => {
    return jwt.sign(
        { id: userId },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN
        }
    );
};

// Export the function to use it in other files
module.exports = generateToken;