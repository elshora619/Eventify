const mongoose = require("mongoose");
const crypto = require("crypto");

const Event = require("../models/Event");
const TicketType = require("../models/TicketType");
const Booking = require("../models/Booking");
const Ticket = require("../models/Ticket");

// Attendees may cancel a booking until this long before the event starts
const CANCELLATION_CUTOFF_MS = 24 * 60 * 60 * 1000;

// True when MongoDB aborted the transaction because of write conflicts
const isTransientTransactionError = (error) =>
    typeof error?.hasErrorLabel === "function" &&
    (error.hasErrorLabel("TransientTransactionError") ||
        error.hasErrorLabel("UnknownTransactionCommitResult"));

// @desc    Create a booking and generate tickets
// @route   POST /api/bookings
// @access  Private (Attendee)

const createBooking = async (req, res) => {
    let session;

    try {
        // ==========================================
        // 1. VALIDATE REQUEST DATA
        // ==========================================

        const { eventId, items } = req.body || {};

        if (!eventId || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                message: "Event ID and at least one ticket item are required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        // ==========================================
        // 2. CONSOLIDATE DUPLICATE TICKET TYPES
        // ==========================================

        const ticketQuantities = new Map();

        for (const item of items) {
            if (
                !item ||
                typeof item !== "object" ||
                !item.ticketType ||
                !mongoose.Types.ObjectId.isValid(item.ticketType) ||
                !Number.isSafeInteger(item.quantity) ||
                item.quantity < 1
            ) {
                return res.status(400).json({
                    message: "Each item must have a valid ticket type and positive integer quantity"
                });
            }

            const ticketTypeId = item.ticketType.toString();

            const currentQuantity =
                ticketQuantities.get(ticketTypeId) || 0;

            const combinedQuantity =
                currentQuantity + item.quantity;

            if (!Number.isSafeInteger(combinedQuantity)) {
                return res.status(400).json({
                    message: "Total ticket quantity is too large"
                });
            }

            ticketQuantities.set(
                ticketTypeId,
                combinedQuantity
            );
        }

        const normalizedItems = Array.from(
            ticketQuantities,
            ([ticketType, quantity]) => ({
                ticketType,
                quantity
            })
        );

        // ==========================================
        // 3. START DATABASE TRANSACTION
        // ==========================================

        session = await mongoose.startSession();

        let booking;
        let generatedTickets = [];

        await session.withTransaction(async () => {

            // Keep transaction-specific data inside the callback.
            // This is important because MongoDB may retry the callback.

            let totalAmount = 0;
            const bookingItems = [];
            const ticketTypesToBook = [];
            const attemptTickets = [];

            // ==========================================
            // 4. VERIFY EVENT AVAILABILITY
            // ==========================================

            const event = await Event.findOne({
                _id: eventId,
                status: "published",
                date: { $gt: new Date() }
            }).session(session);

            if (!event) {
                const error = new Error(
                    "Event not found or unavailable for booking"
                );
                error.statusCode = 404;
                throw error;
            }

            // ==========================================
            // 5. VALIDATE SELECTED TICKET TYPES
            // ==========================================

            for (const item of normalizedItems) {

                const ticketType = await TicketType.findOne({
                    _id: item.ticketType,
                    event: eventId
                }).session(session);

                if (!ticketType) {
                    const error = new Error(
                        "Ticket type not found for this event"
                    );
                    error.statusCode = 404;
                    throw error;
                }

                if (ticketType.availableQuantity < item.quantity) {
                    const error = new Error(
                        `Not enough ${ticketType.name} tickets available`
                    );
                    error.statusCode = 400;
                    throw error;
                }

                const itemTotal =
                    ticketType.price * item.quantity;

                totalAmount += itemTotal;

                bookingItems.push({
                    ticketType: ticketType._id,
                    quantity: item.quantity,
                    unitPrice: ticketType.price
                });

                ticketTypesToBook.push({
                    ticketType,
                    quantity: item.quantity
                });
            }

            // ==========================================
            // 6. CREATE BOOKING
            // ==========================================

            const createdBookings = await Booking.create(
                [{
                    attendee: req.user._id,
                    event: event._id,
                    items: bookingItems,
                    totalAmount,
                    status: "confirmed",
                    checkoutStatus: "simulated_paid"
                }],
                { session }
            );

            const currentBooking = createdBookings[0];

            // ==========================================
            // 7. UPDATE INVENTORY ATOMICALLY
            // ==========================================

            for (const item of ticketTypesToBook) {

                const updatedTicketType = await TicketType.updateOne(
                    {
                        _id: item.ticketType._id,
                        event: event._id,
                        availableQuantity: {
                            $gte: item.quantity
                        }
                    },
                    {
                        $inc: {
                            availableQuantity: -item.quantity,
                            soldQuantity: item.quantity
                        }
                    },
                    { session }
                );

                if (updatedTicketType.modifiedCount !== 1) {
                    const error = new Error(
                        "Ticket availability changed. Please try again."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                // ==========================================
                // 8. GENERATE INDIVIDUAL TICKETS
                // ==========================================

                for (let i = 0; i < item.quantity; i++) {
                    attemptTickets.push({
                        booking: currentBooking._id,
                        event: event._id,
                        attendee: req.user._id,
                        ticketType: item.ticketType._id,
                        qrCodeToken: crypto.randomBytes(32).toString("hex"),
                        status: "valid"
                    });
                }
            }

            // ==========================================
            // 9. SAVE GENERATED TICKETS
            // ==========================================

            await Ticket.insertMany(
                attemptTickets,
                { session }
            );

            // Assign results only after all transaction operations succeed.
            booking = currentBooking;
            generatedTickets = attemptTickets;
        });

        // ==========================================
        // 10. RETURN SUCCESS RESPONSE
        // ==========================================

        return res.status(201).json({
            message: "Booking completed successfully",
            booking,
            tickets: generatedTickets.map(ticket => ({
                event: ticket.event,
                ticketType: ticket.ticketType,
                status: ticket.status
            }))
        });

    } catch (error) {
        console.error("Create Booking Error:", error);

        // Heavy contention can exhaust the transaction retries. The data
        // is still consistent (the transaction was aborted), so tell the
        // client to retry instead of reporting a server error.
        if (isTransientTransactionError(error)) {
            return res.status(409).json({
                message: "Ticket availability changed. Please try again."
            });
        }

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Server error while creating booking"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// @desc    Get all bookings belonging to the logged-in attendee
// @route   GET /api/bookings/my-bookings
// @access  Private (Attendee)
const getMyBookings = async (req, res) => {
    try {
        // Find bookings created by the logged-in attendee
        const bookings = await Booking.find({
            attendee: req.user._id
        })
            // Retrieve event information
            .populate({
                path: "event",
                select: "title date venue status organizer",
                populate: { path: "organizer", select: "name" }
            })

            // Retrieve ticket type names
            .populate("items.ticketType", "name")

            // Show newest bookings first
            .sort({ createdAt: -1 });

        return res.status(200).json({
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Get My Bookings Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving bookings"
        });
    }
};

// @desc    Get details of a specific booking
// @route   GET /api/bookings/:id
// @access  Private (Attendee)
const getBookingById = async (req, res) => {
    try {
        // Find the booking using its ID and the logged-in attendee's ID
        const booking = await Booking.findOne({
            _id: req.params.id,
            attendee: req.user._id
        })
            // Retrieve event information
            .populate({
                path: "event",
                select: "title date venue status organizer",
                populate: { path: "organizer", select: "name" }
            })

            // Retrieve ticket type names
            .populate("items.ticketType", "name");

        // Check whether the booking exists and belongs to this attendee
        if (!booking) {
            return res.status(404).json({
                message: "Booking not found"
            });
        }

        return res.status(200).json({
            booking
        });

    } catch (error) {
        console.error("Get Booking Details Error:", error);

        // Handle an invalid MongoDB ObjectId
        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid booking ID"
            });
        }

        return res.status(500).json({
            message: "Server error while retrieving booking"
        });
    }
};

// @desc    Cancel a booking and restore ticket inventory
// @route   PATCH /api/bookings/:id/cancel
// @access  Private (Attendee)
const cancelBooking = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            message: "Invalid booking ID"
        });
    }

    const session = await mongoose.startSession();

    try {
        let cancelledBooking;

        await session.withTransaction(async () => {
            // Find the booking belonging to the logged-in attendee
            const booking = await Booking.findOne({
                _id: req.params.id,
                attendee: req.user._id
            }).session(session);

            if (!booking) {
                const error = new Error("Booking not found");
                error.statusCode = 404;
                throw error;
            }

            // Prevent cancelling an already cancelled booking
            if (booking.status === "cancelled") {
                const error = new Error("Booking is already cancelled");
                error.statusCode = 400;
                throw error;
            }

            // Only confirmed bookings can be cancelled
            if (booking.status !== "confirmed") {
                const error = new Error("This booking cannot be cancelled");
                error.statusCode = 400;
                throw error;
            }

            // Cancellation closes 24 hours before the event
            const event = await Event.findById(booking.event).session(session);

            if (
                !event ||
                event.date.getTime() - Date.now() <= CANCELLATION_CUTOFF_MS
            ) {
                const error = new Error(
                    "Bookings can only be cancelled until 24 hours before the event"
                );
                error.statusCode = 400;
                throw error;
            }

            // A booking with checked-in tickets cannot be cancelled
            const usedTickets = await Ticket.countDocuments({
                booking: booking._id,
                status: "used"
            }).session(session);

            if (usedTickets > 0) {
                const error = new Error(
                    "This booking cannot be cancelled because a ticket was already checked in"
                );
                error.statusCode = 400;
                throw error;
            }

            // Conditional status transition. Two simultaneous cancellations
            // both try to write this document: only one can succeed, the
            // other one is retried and then sees the booking as cancelled.
            cancelledBooking = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    attendee: req.user._id,
                    status: "confirmed"
                },
                {
                    $set: {
                        status: "cancelled",
                        checkoutStatus: "refunded"
                    }
                },
                { returnDocument: "after", session }
            );

            if (!cancelledBooking) {
                const error = new Error("Booking is already cancelled");
                error.statusCode = 400;
                throw error;
            }

            // Mark all tickets belonging to this booking as cancelled
            const ticketUpdate = await Ticket.updateMany(
                { booking: booking._id, status: "valid" },
                { $set: { status: "cancelled" } },
                { session }
            );

            const expectedTickets = booking.items.reduce(
                (sum, item) => sum + item.quantity,
                0
            );

            // The tickets must match the booking exactly, otherwise
            // restoring inventory would corrupt the counters.
            if (ticketUpdate.modifiedCount !== expectedTickets) {
                const error = new Error(
                    "Booking tickets are inconsistent and cannot be cancelled"
                );
                error.statusCode = 409;
                throw error;
            }

            // Restore the quantity of every ticket type exactly once
            for (const item of booking.items) {
                const updatedTicketType = await TicketType.updateOne(
                    {
                        _id: item.ticketType,
                        event: booking.event,
                        soldQuantity: { $gte: item.quantity }
                    },
                    {
                        $inc: {
                            availableQuantity: item.quantity,
                            soldQuantity: -item.quantity
                        }
                    },
                    { session }
                );

                if (updatedTicketType.modifiedCount !== 1) {
                    const error = new Error("Failed to restore ticket inventory");
                    error.statusCode = 409;
                    throw error;
                }
            }
        });

        return res.status(200).json({
            message: "Booking cancelled successfully",
            booking: cancelledBooking
        });

    } catch (error) {
        console.error("Cancel Booking Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid booking ID"
            });
        }

        if (isTransientTransactionError(error)) {
            return res.status(409).json({
                message: "The booking is being modified. Please try again."
            });
        }

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Server error while cancelling booking"
        });

    } finally {
        await session.endSession();
    }
};


module.exports = {
    createBooking,
    getMyBookings,
    getBookingById,
    cancelBooking
};