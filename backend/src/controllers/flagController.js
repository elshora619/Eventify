const mongoose = require("mongoose");

const Flag = require("../models/Flag");
const Event = require("../models/Event");
const Booking = require("../models/Booking");
const Ticket = require("../models/Ticket");


const createFlag = async (req, res) => {
    try {
        const { eventId, reportedUser, reason, description } = req.body || {};
        const reporterId = req.user._id;
        const reporterRoles = req.user.roles || [];

        // 1. Validate required fields.
        if (!eventId || !reportedUser || !reason) {
            return res.status(400).json({
                message: "Please provide event ID, reported user, and reason"
            });
        }

        // 2. Validate MongoDB IDs.
        if (
            !mongoose.Types.ObjectId.isValid(eventId) ||
            !mongoose.Types.ObjectId.isValid(reportedUser)
        ) {
            return res.status(400).json({
                message: "Invalid event ID or reported user ID"
            });
        }

        // 3. Prevent users from flagging themselves.
        if (reporterId.toString() === reportedUser.toString()) {
            return res.status(400).json({
                message: "You cannot flag yourself"
            });
        }

        // 4. Find the event.
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // 5. Validate the reporting workflow.
        let isValidFlag = false;

        if (reporterRoles.includes("attendee")) {

            // Attendees can flag the organizer of the event.
            const allowedReasons = [
                "event_cancelled_without_notice",
                "event_misrepresentation"
            ];

            if (!allowedReasons.includes(reason)) {
                return res.status(400).json({
                    message: "Invalid reason for an attendee flag"
                });
            }

            if (event.organizer.toString() !== reportedUser.toString()) {
                return res.status(400).json({
                    message: "You can only flag the organizer of this event"
                });
            }

            // A cancellation flag only makes sense for a cancelled event
            if (
                reason === "event_cancelled_without_notice" &&
                event.status !== "cancelled"
            ) {
                return res.status(400).json({
                    message: "This event has not been cancelled"
                });
            }

            // The attendee must have a booking for this event. Any status
            // counts: bookings are cancelled automatically when the
            // organizer cancels the event.
            const hasBooking = await Booking.exists({
                event: eventId,
                attendee: reporterId
            });

            if (!hasBooking) {
                return res.status(403).json({
                    message: "You can only flag organizers of events you booked"
                });
            }

            isValidFlag = true;

        } else if (reporterRoles.includes("organizer")) {

            // Organizers can flag attendees for no-show.
            if (reason !== "attendee_no_show") {
                return res.status(400).json({
                    message: "Organizers can only flag attendees for no-show"
                });
            }

            if (event.organizer.toString() !== reporterId.toString()) {
                return res.status(403).json({
                    message: "You do not own this event"
                });
            }

            // The event must have already taken place.
            if (new Date(event.date) >= new Date()) {
                return res.status(400).json({
                    message: "You can only flag an attendee after the event"
                });
            }

            // Verify that the reported attendee has a confirmed booking.
            const booking = await Booking.findOne({
                event: eventId,
                attendee: reportedUser,
                status: "confirmed"
            });

            if (!booking) {
                return res.status(400).json({
                    message: "This attendee does not have a confirmed booking for this event"
                });
            }

            // An attendee who was checked in did attend
            const attended = await Ticket.exists({
                event: eventId,
                attendee: reportedUser,
                status: "used"
            });

            if (attended) {
                return res.status(400).json({
                    message: "This attendee was checked in and cannot be flagged as a no-show"
                });
            }

            isValidFlag = true;

        } else {
            return res.status(403).json({
                message: "Your account cannot submit flags"
            });
        }

        // 6. Save the flag.
        if (!isValidFlag) {
            return res.status(400).json({
                message: "Invalid flag submission"
            });
        }

        // Prevent duplicate flags. The check below covers normal use; the
        // E11000 handler covers simultaneous submissions once the unique
        // index from scripts/create-flag-unique-index.js exists.
        const duplicate = await Flag.exists({
            reporter: reporterId,
            reportedUser,
            event: eventId,
            reason
        });

        if (duplicate) {
            return res.status(409).json({
                message: "You have already submitted this flag"
            });
        }

        const flag = await Flag.create({
            reporter: reporterId,
            reportedUser,
            event: eventId,
            reason,
            description: description || ""
        });

        return res.status(201).json({
            message: "Flag submitted successfully",
            flag
        });

    } catch (error) {
        console.error("Create Flag Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already submitted this flag"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while submitting flag"
        });
    }
};

const getMyFlags = async (req, res) => {
    try {
        const flags = await Flag.find({
            reporter: req.user._id
        })
            .populate("reportedUser", "name email")
            .populate("event", "title date")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            count: flags.length,
            flags
        });

    } catch (error) {
        console.error("Get My Flags Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving flags"
        });
    }
};

module.exports = {
    createFlag,
    getMyFlags
};