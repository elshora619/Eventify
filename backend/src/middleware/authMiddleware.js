
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Protect routes by verifying the user's JWT
const protect = async (req, res, next) => {
    try {
        let token;

        // Check whether the Authorization header contains a Bearer token
        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer ")
        ) {
            // Extract the token without the "Bearer " prefix
            token = req.headers.authorization.split(" ")[1];
        }

        // Reject requests without a token
        if (!token) {
            return res.status(401).json({
                message: "Not authorized, no token provided"
            });
        }

        // Verify the token using our secret key
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        });

        // Find the user associated with the token
        const user = await User.findById(decoded.id);

        // Reject the request if the user no longer exists
        if (!user) {
            return res.status(401).json({
                message: "Not authorized, user no longer exists"
            });
        }

        // Attach the authenticated user to the request
        req.user = user;

        // Continue to the next middleware or controller
        next();

    } catch (error) {
        return res.status(401).json({
            message: "Not authorized, token is invalid or expired"
        });
    }
};



const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        // Check whether the user is authenticated
        if (!req.user) {
            return res.status(401).json({
                message: "Not authorized, please log in"
            });
        }

        // Check whether the user has at least one allowed role
        const hasPermission = req.user.roles.some(role =>
            allowedRoles.includes(role)
        );

        // Reject users who don't have the required role
        if (!hasPermission) {
            return res.status(403).json({
                message: "Access denied: insufficient permissions"
            });
        }

        // Allow the request to continue
        next();
    };
};


// Export the middleware
module.exports = {
    protect,
    authorize 
};
