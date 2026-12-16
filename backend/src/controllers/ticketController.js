const mongoose = require("mongoose");
const Event = require("../models/Event");
const TicketType = require("../models/TicketType");
const Ticket = require("../models/Ticket");
const User = require("../models/User");

// @desc    Create a ticket type for an event
// @route   POST /api/events/:eventId/ticket-types
// @access  Private (Organizer)

const createTicketType = async (req, res) => {
    let session;

    try {
        const { name, price, totalQuantity } = req.body || {};
        const { eventId } = req.params;

        // 1. Validate required fields
        if (
            !name ||
            price === undefined ||
            totalQuantity === undefined
        ) {
            return res.status(400).json({
                message: "Please provide name, price, and total quantity"
            });
        }

        // 2. Validate price
        if (
            !Number.isFinite(Number(price)) ||
            Number(price) < 0
        ) {
            return res.status(400).json({
                message: "Price must be a valid non-negative number"
            });
        }

        // 3. Validate quantity
        if (
            !Number.isSafeInteger(Number(totalQuantity)) ||
            Number(totalQuantity) < 1
        ) {
            return res.status(400).json({
                message: "Total quantity must be a positive integer"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        const requestedQuantity = Number(totalQuantity);

        // 4. Verify event and organizer ownership
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        if (
            event.organizer.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                message: "You are not allowed to manage tickets for this event"
            });
        }

        if (["cancelled", "completed"].includes(event.status)) {
            return res.status(400).json({
                message: "Cannot add tickets to this event"
            });
        }

        // 5. Start transaction
        session = await mongoose.startSession();

        let ticketType;

        await session.withTransaction(async () => {

            // 6. Atomically reserve event capacity
            const updatedEvent = await Event.findOneAndUpdate(
                {
                    _id: eventId,
                    organizer: req.user._id,
                    status: { $nin: ["cancelled", "completed"] },
                    $expr: {
                        $lte: [
                            {
                                $add: [
                                    "$allocatedTicketQuantity",
                                    requestedQuantity
                                ]
                            },
                            "$capacity"
                        ]
                    }
                },
                {
                    $inc: {
                        allocatedTicketQuantity: requestedQuantity
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!updatedEvent) {
                const error = new Error(
                    "Ticket quantities exceed the event capacity"
                );
                error.statusCode = 400;
                throw error;
            }

            // 7. Create ticket type inside the same transaction
            const createdTicketTypes = await TicketType.create(
                [{
                    event: eventId,
                    name,
                    price: Number(price),
                    totalQuantity: requestedQuantity,
                    availableQuantity: requestedQuantity,
                    soldQuantity: 0
                }],
                { session }
            );

            ticketType = createdTicketTypes[0];
        });

        return res.status(201).json({
            message: "Ticket type created successfully",
            ticketType
        });

    } catch (error) {
        console.error("Create Ticket Type Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "A ticket type with this name already exists for this event"
            });
        }

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while creating ticket type"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// @desc    Get all ticket types for an event
// @route   GET /api/events/:eventId/ticket-types
// @access  Private (Organizer)
const getEventTicketTypes = async (req, res) => {
    try {
        const { eventId } = req.params;

        // Find the event
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // Check event ownership
        if (event.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "You are not allowed to view tickets for this event"
            });
        }

        // Get all ticket types for this event
        const ticketTypes = await TicketType.find({
            event: eventId
        }).sort({ price: 1 });

        return res.status(200).json({
            count: ticketTypes.length,
            ticketTypes
        });

    } catch (error) {
        console.error("Get Event Ticket Types Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving ticket types"
        });
    }
};


// @desc    Get available ticket types for attendees
// @route   GET /api/events/:eventId/available-ticket-types
// @access  Public
const getAvailableTicketTypes = async (req, res) => {
    try {
        const { eventId } = req.params;

        // Find the event
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // Only published upcoming events are available
        if (
            event.status !== "published" ||
            event.date <= new Date()
        ) {
            return res.status(400).json({
                message: "This event is not available for booking"
            });
        }

        // Find ticket types that still have available tickets
        const ticketTypes = await TicketType.find({
            event: eventId,
            availableQuantity: { $gt: 0 }
        }).select("name price availableQuantity");

        return res.status(200).json({
            event: event.title,
            count: ticketTypes.length,
            ticketTypes
        });

    } catch (error) {
        console.error("Get Available Ticket Types Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving available tickets"
        });
    }
};

// @desc    Get all tickets belonging to the logged-in attendee
// @route   GET /api/tickets/my-tickets
// @access  Private (Attendee)
const getMyTickets = async (req, res) => {
    try {
        // Find all tickets belonging to the logged-in attendee
        const tickets = await Ticket.find({
            attendee: req.user._id
        })
            // Explicitly retrieve the hidden QR token
            .select("+qrCodeToken")

            // Retrieve event information
            .populate({
                path: "event",
                select: "title date venue organizer",
                populate: { path: "organizer", select: "name" }
            })

            // Retrieve ticket type information
            .populate("ticketType", "name price")

            // Retrieve booking status
            .populate("booking", "status checkoutStatus")

            // Show newest tickets first
            .sort({ createdAt: -1 });

        return res.status(200).json({
            count: tickets.length,
            tickets: tickets.map(ticket => ({
                _id: ticket._id,
                event: ticket.event,
                ticketType: ticket.ticketType,
                booking: ticket.booking,
                status: ticket.status,
                checkedInAt: ticket.checkedInAt,

                // Only expose QR information for valid tickets
                qrCodeToken: ticket.status === "valid"
                    ? ticket.qrCodeToken
                    : null
            }))
        });

    } catch (error) {
        console.error("Get My Tickets Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving tickets"
        });
    }
};


// @desc    Check in an attendee using their QR token
// @route   POST /api/tickets/check-in
// @access  Private (Organizer)
const checkInTicket = async (req, res) => {
    try {
        const { qrCodeToken } = req.body || {};

        // Validate the QR token
        if (!qrCodeToken || typeof qrCodeToken !== "string") {
            return res.status(400).json({
                message: "QR code token is required"
            });
        }

        // Find the ticket and retrieve its event information
        const ticket = await Ticket.findOne({
            qrCodeToken
        }).populate("event", "title organizer status");

        if (!ticket || !ticket.event) {
            return res.status(404).json({
                message: "Invalid QR code"
            });
        }

        // Verify that this organizer owns the event
        if (
            ticket.event.organizer.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                message: "You are not authorized to check in tickets for this event"
            });
        }

        // Tickets of a cancelled event can never be used
        if (ticket.event.status === "cancelled") {
            return res.status(400).json({
                message: "This event has been cancelled"
            });
        }

        // Make sure the ticket is still valid
        if (ticket.status !== "valid") {
            return res.status(400).json({
                message: `Ticket cannot be used. Current status: ${ticket.status}`
            });
        }

        // Atomically mark the ticket as used
        const checkedInTicket = await Ticket.findOneAndUpdate(
            {
                _id: ticket._id,
                status: "valid"
            },
            {
                $set: {
                    status: "used",
                    checkedInAt: new Date()
                }
            },
            {
                returnDocument: "after"
            }
        );

        // Another request may have checked in the ticket first
        if (!checkedInTicket) {
            return res.status(400).json({
                message: "Ticket has already been checked in or is no longer valid"
            });
        }

        return res.status(200).json({
            message: "Ticket checked in successfully",
            ticket: {
                _id: checkedInTicket._id,
                event: ticket.event.title,
                status: checkedInTicket.status,
                checkedInAt: checkedInTicket.checkedInAt
            }
        });

    } catch (error) {
        console.error("Check In Ticket Error:", error);

        return res.status(500).json({
            message: "Server error while checking in ticket"
        });
    }
};


// @desc    Get the attendee list for an event
// @route   GET /api/events/:eventId/attendees
// @access  Private (Organizer)
const getEventAttendees = async (req, res) => {
    try {
        const { eventId } = req.params;

        // Find the event
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // Verify that the logged-in organizer owns this event
        if (
            event.organizer.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                message: "You are not allowed to view this event's attendees"
            });
        }

        // Retrieve all tickets for this event
        const tickets = await Ticket.find({
            event: eventId
        })
            // Retrieve attendee information
            .populate("attendee", "name email")

            // Retrieve ticket type information
            .populate("ticketType", "name price")

            // Retrieve booking information
            .populate("booking", "totalAmount status checkoutStatus")

            // Show newest tickets first
            .sort({ createdAt: -1 });

        return res.status(200).json({
            event: {
                id: event._id,
                title: event.title
            },
            count: tickets.length,
            attendees: tickets.map(ticket => ({
                ticketId: ticket._id,
                attendee: ticket.attendee,
                ticketType: ticket.ticketType,
                booking: ticket.booking,
                ticketStatus: ticket.status,
                checkedInAt: ticket.checkedInAt
            }))
        });

    } catch (error) {
        console.error("Get Event Attendees Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving event attendees"
        });
    }
};


module.exports = {
    createTicketType,
    getEventTicketTypes,
    getAvailableTicketTypes,
    getMyTickets,
    checkInTicket,
    getEventAttendees
};
