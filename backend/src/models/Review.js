
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        rating: {
            type: Number,
            required: [true, "Rating is required"],
            min: 1,
            max: 5,
            validate: {
                validator: Number.isInteger,
                message: "Rating must be an integer between 1 and 5"
            }
        }
    },
    {
        timestamps: true
    }
);

// One review per attendee per event
reviewSchema.index(
    { event: 1, attendee: 1 },
    { unique: true }
);

const Review = mongoose.model("Review", reviewSchema);

module.exports = Review;
