const User = require("../models/User");
const bcrypt = require("bcrypt");
const generateToken = require("../utils/generateToken");

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
    try {
        // Extract registration data from the request body
        const { name, email, password, role } = req.body || {};

        // Check that all required fields are provided
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please provide name, email, and password"
            });
        }

        // Validate the input types before using them
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Name, email, and password must be text"
            });
        }

        if (name.trim().length < 2 || name.trim().length > 50) {
            return res.status(400).json({
                message: "Name must be between 2 and 50 characters"
            });
        }

        if (!EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                message: "Please provide a valid email address"
            });
        }

        // Validate the ORIGINAL password (not the hash)
        if (password.length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
            });
        }

        // bcrypt only uses the first 72 bytes of its input
        if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
            return res.status(400).json({
                message: `Password must not exceed ${MAX_PASSWORD_BYTES} bytes`
            });
        }

        // Validate the requested role. It must be a plain string, so arrays
        // or objects cannot be used to smuggle extra roles in.
        // (an absent or empty role keeps meaning "attendee", as before)
        const userRole =
            role === undefined || role === null || role === "" ? "attendee" : role;

        if (
            typeof userRole !== "string" ||
            !["attendee", "organizer"].includes(userRole)
        ) {
            return res.status(400).json({
                message: "Invalid user role"
            });
        }

        // Check whether the email is already registered
        const existingUser = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        // Hash the password before storing it
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create the new user in MongoDB
        const user = await User.create({
            name: name.trim(),
            email: email.trim(),
            password: hashedPassword,
            roles: [userRole]
        });

        // Generate an authentication token
        const token = generateToken(user._id);

        // Return user information and token
        return res.status(201).json({
            message: "User registered successfully",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                roles: user.roles
            }
        });

    } catch (error) {
        console.error("Registration Error:", error);

        // Two simultaneous registrations with the same email
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error during registration"
        });
    }
};


// @desc    Authenticate an existing user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    try {
        // Extract login credentials from the request body
        const { email, password } = req.body || {};

        // Check that both fields are provided
        if (!email || !password) {
            return res.status(400).json({
                message: "Please provide email and password"
            });
        }

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({
                message: "Email and password must be text"
            });
        }

        // Find the user by email and explicitly include the password
        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        // Check whether the user exists
        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Compare the entered password with the stored hash
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        // Reject the login if the password is incorrect
        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Generate a new JWT for the authenticated user
        const token = generateToken(user._id);

        // Return the token and safe user information
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                roles: user.roles
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "Server error during login"
        });
    }
};


// Export the controller function
module.exports = {
    registerUser,
    loginUser
};
