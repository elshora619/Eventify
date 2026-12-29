
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
    {
        // Event owner
        organizer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        // Basic event information
        title: {
            type: String,
            required: [true, "Event title is required"],
            trim: true,
            minlength: 3,
            maxlength: 100
        },

        description: {
            type: String,
            required: [true, "Event description is required"],
            trim: true,
            maxlength: 3000
        },

        category: {
            type: String,
            required: [true, "Event category is required"],
            trim: true
        },

        // Event schedule
        date: {
            type: Date,
            required: [true, "Event date is required"],
            index: true
        },

        // Event location
        venue: {
            name: {
                type: String,
                required: true,
                trim: true
            },
            address: {
                type: String,
                required: true,
                trim: true
            }
        },

        image: {
            type: String,
            default: null
        },

        // Maximum event capacity
        capacity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Capacity must be an integer"
            }
        },

        // Event lifecycle
        status: {
            type: String,
            enum: ["draft", "published", "cancelled", "completed"],
            default: "published"
        },

        allocatedTicketQuantity: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Allocated ticket quantity must be an integer"
            }
        }
    },
    {
        timestamps: true
    }
);

// Index for browsing published events by date
eventSchema.index({ status: 1, date: 1 });

// Export model
const Event = mongoose.model("Event", eventSchema);

module.exports = Event;
