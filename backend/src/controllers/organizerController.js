const Event = require("../models/Event");
const TicketType = require("../models/TicketType");
const Booking = require("../models/Booking");
const Ticket = require("../models/Ticket");

const round = (value, decimals) => {
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
};

// Percentage with a safe zero denominator
const percentage = (part, whole) =>
    whole > 0 ? round((part / whole) * 100, 1) : 0;

// Lifecycle bucket of an event. Every event falls into exactly one.
// cancelled > draft > completed/past > upcoming
const classifyEvent = (event, now) => {
    if (event.status === "cancelled") return "cancelled";
    if (event.status === "draft") return "draft";
    if (event.status === "completed") return "past";
    return event.date < now ? "past" : "upcoming";
};

// @desc    Aggregated statistics for the logged-in organizer
// @route   GET /api/organizer/dashboard
// @access  Private (Organizer)
//
// Read-only. Everything is scoped to req.user (never to client input) and
// computed with one query for the events plus three aggregations that
// group by event, so the number of queries does not grow with the number
// of events.
//
// Rules:
//  - Cancelled events contribute nothing to ticket, booking, revenue and
//    check-in totals: their bookings were cancelled and refunded and
//    their inventory is no longer sold.
//  - ticketsSold uses TicketType.soldQuantity.
//  - ticketsAvailable (overview) only counts events that can still sell
//    tickets (published and upcoming).
//  - Revenue only counts confirmed bookings paid through the simulated
//    checkout. Amounts are plain numbers, rounded to 2 decimals.
//  - Check-in rate = used / (used + valid) tickets, in percent; cancelled
//    tickets are excluded. 0 when there are no such tickets.
const getDashboard = async (req, res) => {
    try {
        const now = new Date();

        const events = await Event.find({ organizer: req.user._id })
            .select("title date status capacity allocatedTicketQuantity")
            .sort({ date: -1 })
            .lean();

        const eventIds = events.map(event => event._id);

        const [inventoryRows, bookingRows, ticketRows] = eventIds.length === 0
            ? [[], [], []]
            : await Promise.all([
                TicketType.aggregate([
                    { $match: { event: { $in: eventIds } } },
                    {
                        $group: {
                            _id: "$event",
                            sold: { $sum: "$soldQuantity" },
                            available: { $sum: "$availableQuantity" }
                        }
                    }
                ]),
                Booking.aggregate([
                    { $match: { event: { $in: eventIds }, status: "confirmed" } },
                    {
                        $group: {
                            _id: "$event",
                            confirmedBookings: { $sum: 1 },
                            revenue: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$checkoutStatus", "simulated_paid"] },
                                        "$totalAmount",
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Ticket.aggregate([
                    {
                        $match: {
                            event: { $in: eventIds },
                            status: { $in: ["valid", "used"] }
                        }
                    },
                    {
                        $group: {
                            _id: "$event",
                            used: { $sum: { $cond: [{ $eq: ["$status", "used"] }, 1, 0] } },
                            valid: { $sum: { $cond: [{ $eq: ["$status", "valid"] }, 1, 0] } }
                        }
                    }
                ])
            ]);

        const byEvent = (rows) =>
            new Map(rows.map(row => [row._id.toString(), row]));
        const inventory = byEvent(inventoryRows);
        const bookings = byEvent(bookingRows);
        const tickets = byEvent(ticketRows);

        const overview = {
            totalEvents: events.length,
            upcomingEvents: 0,
            draftEvents: 0,
            cancelledEvents: 0,
            completedOrPastEvents: 0,
            totalTicketsSold: 0,
            totalTicketsAvailable: 0,
            totalConfirmedBookings: 0,
            totalRevenue: 0,
            checkedInTickets: 0,
            checkInRate: 0
        };

        let usedTotal = 0;
        let usableTotal = 0; // used + valid

        const eventSummaries = events.map(event => {
            const key = event._id.toString();
            const bucket = classifyEvent(event, now);
            const cancelled = bucket === "cancelled";

            const stock = inventory.get(key);
            const booked = bookings.get(key);
            const checked = tickets.get(key);

            const ticketsSold = cancelled ? 0 : (stock?.sold || 0);
            const ticketsAvailable = cancelled ? 0 : (stock?.available || 0);
            const confirmedBookings = cancelled ? 0 : (booked?.confirmedBookings || 0);
            const revenue = cancelled ? 0 : round(booked?.revenue || 0, 2);
            const used = checked?.used || 0;
            const valid = checked?.valid || 0;

            if (bucket === "upcoming") overview.upcomingEvents += 1;
            if (bucket === "draft") overview.draftEvents += 1;
            if (bucket === "cancelled") overview.cancelledEvents += 1;
            if (bucket === "past") overview.completedOrPastEvents += 1;

            if (!cancelled) {
                overview.totalTicketsSold += ticketsSold;
                overview.totalConfirmedBookings += confirmedBookings;
                overview.totalRevenue += revenue;
                usedTotal += used;
                usableTotal += used + valid;
            }

            // Only events that can still sell tickets have tickets "available"
            if (bucket === "upcoming") {
                overview.totalTicketsAvailable += ticketsAvailable;
            }

            return {
                _id: event._id,
                title: event.title,
                date: event.date,
                status: event.status,
                capacity: event.capacity,
                allocatedTicketQuantity: event.allocatedTicketQuantity,
                ticketsSold,
                ticketsAvailable,
                confirmedBookings,
                revenue,
                checkedInTickets: used,
                checkInRate: percentage(used, used + valid)
            };
        });

        overview.totalRevenue = round(overview.totalRevenue, 2);
        overview.checkedInTickets = usedTotal;
        overview.checkInRate = percentage(usedTotal, usableTotal);

        return res.status(200).json({
            overview,
            events: eventSummaries
        });

    } catch (error) {
        console.error("Organizer Dashboard Error:", error);

        return res.status(500).json({
            message: "Server error while retrieving dashboard statistics"
        });
    }
};

module.exports = {
    getDashboard
};
