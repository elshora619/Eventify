
const mongoose = require("mongoose");
const Event = require("../models/Event");
const TicketType = require("../models/TicketType");
const Ticket = require("../models/Ticket");
const Booking = require("../models/Booking");

// @desc    Create a new event
// @route   POST /api/events
// @access  Private (Organizer)
const createEvent = async (req, res) => {
    try {
        // Extract event information from the request body
        const {
            title,
            description,
            category,
            date,
            venue,
            image,
            capacity
        } = req.body || {};

        // Check required fields
        if (
            !title ||
            !description ||
            !category ||
            !date ||
            !venue?.name ||
            !venue?.address ||
            capacity === undefined
        ) {
            return res.status(400).json({
                message: "Please provide all required event fields"
            });
        }

        // Validate that the event date is in the future
        if (new Date(date) <= new Date()) {
            return res.status(400).json({
                message: "Event date must be in the future"
            });
        }

        // Create the event and associate it with the logged-in organizer
        const event = await Event.create({
            organizer: req.user._id,
            title,
            description,
            category,
            date,
            venue,
            image,
            capacity
        });

        // Return the newly created event
        return res.status(201).json({
            message: "Event created successfully",
            event
        });

    } catch (error) {
        console.error("Create Event Error:", error);

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while creating event"
        });
    }
};

// @desc    Get all published events
// @route   GET /api/events
// @access  Public
const MAX_PAGE_SIZE = 50;
const MAX_SEARCH_LENGTH = 100;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Validates the optional query parameters of GET /api/events.
// Returns { error } for malformed input, otherwise the parsed values.
const parseEventQuery = (query) => {
    for (const key of ["q", "category", "from", "to", "page", "limit"]) {
        if (query[key] !== undefined && typeof query[key] !== "string") {
            return { error: `Invalid value for "${key}"` };
        }
    }

    const parsed = {};

    if (query.q !== undefined && query.q.trim() !== "") {
        parsed.q = query.q.trim();
        if (parsed.q.length > MAX_SEARCH_LENGTH) {
            return { error: `Search text cannot exceed ${MAX_SEARCH_LENGTH} characters` };
        }
    }

    if (query.category !== undefined && query.category.trim() !== "") {
        parsed.category = query.category.trim();
    }

    const parseDate = (name, endOfDay) => {
        const value = query[name];
        if (value === undefined || value.trim() === "") return undefined;
        const text = value.trim();
        const date = new Date(text);
        if (isNaN(date.getTime())) return null;
        // A date without a time as the upper bound includes that whole day
        if (endOfDay && DATE_ONLY_REGEX.test(text)) {
            date.setUTCHours(23, 59, 59, 999);
        }
        return date;
    };

    const from = parseDate("from", false);
    const to = parseDate("to", true);
    if (from === null) return { error: "Invalid 'from' date" };
    if (to === null) return { error: "Invalid 'to' date" };
    if (from && to && from > to) {
        return { error: "'from' date cannot be after 'to' date" };
    }
    parsed.from = from;
    parsed.to = to;

    const parseCount = (name) => {
        const value = query[name];
        if (value === undefined) return undefined;
        const text = value.trim();
        if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1) {
            return null;
        }
        return Number(text);
    };

    const page = parseCount("page");
    const limit = parseCount("limit");
    if (page === null) return { error: "Page must be a positive integer" };
    if (limit === null) return { error: "Limit must be a positive integer" };
    if (limit !== undefined && limit > MAX_PAGE_SIZE) {
        return { error: `Limit cannot exceed ${MAX_PAGE_SIZE}` };
    }
    parsed.page = page;
    parsed.limit = limit;

    return parsed;
};

const getAllEvents = async (req, res) => {
    try {
        const params = parseEventQuery(req.query || {});

        if (params.error) {
            return res.status(400).json({ message: params.error });
        }

        // Published and upcoming events only. A "from" date can narrow the
        // range but never reaches into the past.
        const now = new Date();
        const dateFilter = {
            $gte: params.from && params.from > now ? params.from : now
        };
        if (params.to) {
            dateFilter.$lte = params.to;
        }

        const filter = {
            status: "published",
            date: dateFilter
        };

        if (params.category) {
            filter.category = new RegExp(`^${escapeRegex(params.category)}$`, "i");
        }

        if (params.q) {
            const pattern = new RegExp(escapeRegex(params.q), "i");
            filter.$or = [{ title: pattern }, { description: pattern }];
        }

        const totalEvents = await Event.countDocuments(filter);

        let query = Event.find(filter)
            .populate("organizer", "name")
            .sort({ date: 1, _id: 1 });

        // Without page/limit the endpoint keeps returning every matching
        // event, exactly as before. Pagination is opt-in.
        const paginated = params.page !== undefined || params.limit !== undefined;
        const currentPage = params.page || 1;
        const limit = paginated ? (params.limit || 12) : Math.max(totalEvents, 1);

        if (paginated) {
            query = query.skip((currentPage - 1) * limit).limit(limit);
        }

        const events = await query;
        const totalPages = totalEvents === 0 ? 0 : Math.ceil(totalEvents / limit);

        // "count" is kept for existing consumers
        return res.status(200).json({
            count: events.length,
            events,
            pagination: {
                currentPage,
                limit,
                totalEvents,
                totalPages,
                hasNextPage: currentPage < totalPages,
                hasPreviousPage: currentPage > 1 && totalEvents > 0
            }
        });

    } catch (error) {
        console.error("Get Events Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving events"
        });
    }
};

// @desc    Get a single published event by ID
// @route   GET /api/events/:id
// @access  Public
const getEventById = async (req, res) => {
    try {
        // Find the event using the ID from the URL
        const event = await Event.findOne({
            _id: req.params.id,
            status: "published",
            date: { $gte: new Date() }
        }).populate("organizer", "name");

        // Check if the event exists and is available
        if (!event) {
            return res.status(404).json({
                message: "Event not found or unavailable"
            });
        }

        // Return the event details
        return res.status(200).json({
            event
        });

    } catch (error) {
        // Handle invalid MongoDB ObjectId
        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        console.error("Get Event Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving event"
        });
    }
};

// @desc    Get all events created by the logged-in organizer
// @route   GET /api/events/my-events
// @access  Private (Organizer)
const getMyEvents = async (req, res) => {
    try {
        // Find all events belonging to the logged-in organizer
        const events = await Event.find({
            organizer: req.user._id
        }).sort({ createdAt: -1 });

        // Return the organizer's events
        return res.status(200).json({
            count: events.length,
            events
        });

    } catch (error) {
        console.error("Get My Events Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving your events"
        });
    }
};

// @desc    Update an existing event
// @route   PUT /api/events/:id
// @access  Private (Organizer)
const updateEvent = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        // Find the event by its ID
        const event = await Event.findById(req.params.id);

        // Check if the event exists
        if (!event) {
            return res.status(404).json({
                message: "Event not found"
            });
        }

        // Check if the logged-in organizer owns this event
        if (event.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "You are not allowed to update this event"
            });
        }

        // Prevent updating cancelled or completed events
        if (["cancelled", "completed"].includes(event.status)) {
            return res.status(400).json({
                message: "Cancelled or completed events cannot be updated"
            });
        }

        // Extract the allowed fields from the request body
        const {
            title,
            description,
            category,
            date,
            venue,
            image,
            capacity
        } = req.body || {};

        // Validate the event date if provided
        if (date !== undefined) {
            const updatedDate = new Date(date);

            if (isNaN(updatedDate.getTime()) || updatedDate <= new Date()) {
                return res.status(400).json({
                    message: "Event date must be a valid future date"
                });
            }
        }

        // Validate the capacity if provided
        if (capacity !== undefined && !Number.isSafeInteger(capacity)) {
            return res.status(400).json({
                message: "Capacity must be an integer"
            });
        }

        // Apply the changes to the in-memory document so that the full
        // schema validation (required fields, lengths, min values...) runs
        const changedFields = [];
        const apply = (field, value) => {
            if (value !== undefined) {
                event[field] = value;
                changedFields.push(field);
            }
        };

        apply("title", title);
        apply("description", description);
        apply("category", category);
        apply("date", date);
        apply("venue", venue);
        apply("image", image);
        apply("capacity", capacity);

        await event.validate();

        // Persist the validated values with ONE conditional atomic update.
        // When the capacity changes, the update only matches if the tickets
        // already allocated still fit in the new capacity. This closes the
        // race with createTicketType, which increments the same counter.
        const validated = event.toObject();
        const changes = {};

        for (const field of changedFields) {
            changes[field] = validated[field];
        }

        const filter = {
            _id: event._id,
            organizer: req.user._id,
            status: { $nin: ["cancelled", "completed"] }
        };

        if (capacity !== undefined) {
            filter.allocatedTicketQuantity = { $lte: validated.capacity };
        }

        const updatedEvent = changedFields.length === 0
            ? event
            : await Event.findOneAndUpdate(
                filter,
                { $set: changes },
                { returnDocument: "after" }
            );

        if (!updatedEvent) {
            // Find out why the conditional update did not match
            const current = await Event.findById(event._id);

            if (!current || ["cancelled", "completed"].includes(current.status)) {
                return res.status(400).json({
                    message: "Cancelled or completed events cannot be updated"
                });
            }

            return res.status(400).json({
                message: `Capacity cannot be lower than the ${current.allocatedTicketQuantity} tickets already allocated`
            });
        }

        // Return the updated event
        return res.status(200).json({
            message: "Event updated successfully",
            event: updatedEvent
        });

    } catch (error) {
        console.error("Update Event Error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid event data"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while updating event"
        });
    }
};

// @desc    Cancel an event
// @route   PATCH /api/events/:id/cancel
// @access  Private (Organizer)
const cancelEvent = async (req, res) => {
    let session;

    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid event ID"
            });
        }

        session = await mongoose.startSession();

        let cancelledEvent;

        // The event, its bookings and its tickets must change together.
        await session.withTransaction(async () => {
            const event = await Event.findById(req.params.id).session(session);

            if (!event) {
                const error = new Error("Event not found");
                error.statusCode = 404;
                throw error;
            }

            // Verify that the logged-in organizer owns this event
            if (event.organizer.toString() !== req.user._id.toString()) {
                const error = new Error("You are not allowed to cancel this event");
                error.statusCode = 403;
                throw error;
            }

            if (event.status === "cancelled") {
                const error = new Error("Event is already cancelled");
                error.statusCode = 400;
                throw error;
            }

            if (event.status === "completed") {
                const error = new Error("Completed events cannot be cancelled");
                error.statusCode = 400;
                throw error;
            }

            // Conditional transition: only one cancellation can win
            cancelledEvent = await Event.findOneAndUpdate(
                {
                    _id: event._id,
                    organizer: req.user._id,
                    status: { $nin: ["cancelled", "completed"] }
                },
                { $set: { status: "cancelled" } },
                { returnDocument: "after", session }
            );

            if (!cancelledEvent) {
                const error = new Error("Event is already cancelled");
                error.statusCode = 400;
                throw error;
            }

            // Cancel the valid tickets. Used tickets are kept as history.
            await Ticket.updateMany(
                { event: event._id, status: "valid" },
                { $set: { status: "cancelled" } },
                { session }
            );

            // Cancel the confirmed bookings and mark the simulated payment
            // as refunded. Inventory is intentionally NOT restored: the
            // event no longer sells tickets.
            await Booking.updateMany(
                { event: event._id, status: "confirmed" },
                { $set: { status: "cancelled", checkoutStatus: "refunded" } },
                { session }
            );

            // Touch the ticket types of this event. createBooking writes to
            // the same documents, so a booking transaction that started
            // before this cancellation can never commit next to it: one of
            // the two transactions is retried and then sees the new state.
            await TicketType.updateMany(
                { event: event._id },
                { $set: { updatedAt: new Date() } },
                { session }
            );
        });

        return res.status(200).json({
            message: "Event cancelled successfully",
            event: cancelledEvent
        });

    } catch (error) {
        console.error("Cancel Event Error:", error);

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while cancelling event"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// Export controller functions
module.exports = {
    createEvent,
    getAllEvents,
    getEventById,
    getMyEvents,
    updateEvent,
    cancelEvent
};
