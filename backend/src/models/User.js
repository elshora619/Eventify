
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: 2,
            maxlength: 50
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            // Stores the bcrypt HASH. The minimum length of the real
            // password is enforced in authController before hashing.
            required: [true, "Password is required"],
            select: false
        },

        roles: {
            type: [{
                type: String,
                enum: ["attendee", "organizer"]
            }],
            default: ["attendee"]
        },

        profileImage: {
            type: String,
            default: null
        }
    },
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

module.exports = User;
