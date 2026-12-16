
const Comment = require("../models/Comment");
const Ticket = require("../models/Ticket");
const Event = require("../models/Event");

// @desc    Submit a comment for an event
// @route   POST /api/events/:eventId/comments
// @access  Private (Attendee)
const createComment = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { content } = req.body || {};

        // 1. Validate comment content
        if (
            typeof content !== "string" ||
            content.trim().length === 0
        ) {
            return res.status(400).json({
                message: "Comment content is required"
            });
        }

        if (content.trim().length > 1000) {
            return res.status(400).json({
                message: "Comment cannot exceed 1000 characters"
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
                message: "You must attend the event before commenting"
            });
        }

        // 4. Create the comment
        const comment = await Comment.create({
            event: eventId,
            attendee: req.user._id,
            content: content.trim()
        });

        return res.status(201).json({
            message: "Comment submitted successfully",
            comment
        });

    } catch (error) {
        console.error("Create Comment Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while submitting comment"
        });
    }
};

// @desc    Get all comments for an event
// @route   GET /api/events/:eventId/comments
// @access  Public
const getEventComments = async (req, res) => {
    try {
        const { eventId } = req.params;

        // 1. Check whether the event exists
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // 2. Retrieve all comments for this event
        const comments = await Comment.find({
            event: eventId
        })
            .populate("attendee", "name")
            .sort({ createdAt: -1 });

        // 3. Return comments and total count
        return res.status(200).json({
            event: {
                id: event._id,
                title: event.title
            },
            totalComments: comments.length,
            comments
        });

    } catch (error) {
        console.error("Get Event Comments Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving comments"
        });
    }
};


module.exports = {
    createComment,
    getEventComments
};
