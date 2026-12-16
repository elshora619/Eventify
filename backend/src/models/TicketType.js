
const mongoose = require("mongoose");

const ticketTypeSchema = new mongoose.Schema(
    {
        // Event associated with this ticket type
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
            index: true
        },

        // Ticket information
        name: {
            type: String,
            required: [true, "Ticket type name is required"],
            trim: true,
            maxlength: 50
        },

        price: {
            type: Number,
            required: [true, "Ticket price is required"],
            min: 0
        },

        // Inventory management
        totalQuantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer"
            }
        },

        availableQuantity: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer"
            }
        },

        soldQuantity: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer"
            }
        }
    },
    {
        timestamps: true
    }
);

// A ticket type name must be unique within its event
ticketTypeSchema.index(
    { event: 1, name: 1 },
    { unique: true }
);

const TicketType = mongoose.model(
    "TicketType",
    ticketTypeSchema
);

module.exports = TicketType;
