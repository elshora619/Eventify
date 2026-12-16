
const Review = require("../models/Review");
const Ticket = require("../models/Ticket");
const Event = require("../models/Event");

// @desc    Submit a rating for an event
// @route   POST /api/events/:eventId/reviews
// @access  Private (Attendee)
const createReview = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { rating } = req.body || {};

        // 1. Validate the rating
        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            return res.status(400).json({
                message: "Rating must be an integer between 1 and 5"
            });
        }

        // 2. Check whether the event exists
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // 3. Verify that the attendee checked in
        const attendedTicket = await Ticket.findOne({
            event: eventId,
            attendee: req.user._id,
            status: "used"
        });

        if (!attendedTicket) {
            return res.status(403).json({
                message: "You must attend the event before rating it"
            });
        }

        // 4. Prevent duplicate reviews
        const existingReview = await Review.findOne({
            event: eventId,
            attendee: req.user._id
        });

        if (existingReview) {
            return res.status(409).json({
                message: "You have already rated this event"
            });
        }

        // 5. Create the review
        const review = await Review.create({
            event: eventId,
            attendee: req.user._id,
            rating
        });

        return res.status(201).json({
            message: "Event rating submitted successfully",
            review
        });

    } catch (error) {
        console.error("Create Review Error:", error);

        // Handle duplicate reviews at database level
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already rated this event"
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while submitting rating"
        });
    }
};


// @desc    Get all reviews for an event
// @route   GET /api/events/:eventId/reviews
// @access  Public
const getEventReviews = async (req, res) => {
    try {
        const { eventId } = req.params;

        // 1. Check whether the event exists
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // 2. Retrieve all reviews for this event
        const reviews = await Review.find({
            event: eventId
        })
            .populate("attendee", "name")
            .sort({ createdAt: -1 });

        // 3. Calculate the average rating
        const totalReviews = reviews.length;

        const averageRating = totalReviews > 0
            ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews
            : 0;

        // 4. Return the reviews and statistics
        return res.status(200).json({
            event: {
                id: event._id,
                title: event.title
            },
            totalReviews,
            averageRating: Number(averageRating.toFixed(2)),
            reviews
        });

    } catch (error) {
        console.error("Get Event Reviews Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving event reviews"
        });
    }
};


module.exports = {
    createReview,
    getEventReviews
};
