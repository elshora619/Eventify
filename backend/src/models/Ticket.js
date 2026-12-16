
const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
    {
        // Booking associated with this ticket
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true,
            index: true
        },

        // Event associated with this ticket
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
            index: true
        },

        // Ticket owner
        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        // Ticket category
        ticketType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TicketType",
            required: true
        },

        // Unique QR code token
        qrCodeToken: {
            type: String,
            required: true,
            unique: true,
            select: false
        },

        // Ticket status
        status: {
            type: String,
            enum: ["valid", "used", "cancelled"],
            default: "valid"
        },

        // Check-in information
        checkedInAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Useful for retrieving tickets belonging to an attendee
ticketSchema.index({ attendee: 1, event: 1 });

// Export model
const Ticket = mongoose.model("Ticket", ticketSchema);

module.exports = Ticket;
