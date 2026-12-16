
const mongoose = require("mongoose");

const bookingItemSchema = new mongoose.Schema(
    {
        ticketType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TicketType",
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer"
            }
        },

        // Price at the time of booking
        unitPrice: {
            type: Number,
            required: true,
            min: 0
        }
    },
    {
        _id: false
    }
);

const bookingSchema = new mongoose.Schema(
    {
        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
            index: true
        },

        items: {
            type: [bookingItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "A booking must contain at least one item"
            }
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: ["pending", "confirmed", "cancelled"],
            default: "pending"
        },

        checkoutStatus: {
            type: String,
            enum: ["pending", "simulated_paid", "failed", "refunded"],
            default: "pending"
        }
    },
    {
        timestamps: true
    }
);

// Useful for retrieving an attendee's bookings
bookingSchema.index({ attendee: 1, createdAt: -1 });

const Booking = mongoose.model("Booking", bookingSchema);

module.exports = Booking;
