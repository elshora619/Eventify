const mongoose = require("mongoose");

const flagSchema = new mongoose.Schema(
    {
        reporter: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        reportedUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },
        reason: {
            type: String,
            required: [true, "Flag reason is required"],
            enum: [
    "event_cancelled_without_notice",
    "event_misrepresentation",
    "attendee_no_show"
]
        },
        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: ["pending", "reviewed", "resolved", "rejected"],
            default: "pending"
        }
    },
    {
        timestamps: true,
        // The unique index below must NOT be built automatically when the
        // server starts: on a shared database that would change it without
        // approval (and fail if duplicates exist). Create it explicitly with
        // scripts/create-flag-unique-index.js (dry run by default).
        autoIndex: false
    }
);

// One flag per reporter, reported user, event and reason. Enforced by the
// database so that simultaneous requests cannot create duplicates.
flagSchema.index(
    { reporter: 1, reportedUser: 1, event: 1, reason: 1 },
    { unique: true, name: "reporter_1_reportedUser_1_event_1_reason_1" }
);

flagSchema.index({ reportedUser: 1, createdAt: -1 });
flagSchema.index({ reporter: 1, createdAt: -1 });

const Flag = mongoose.model("Flag", flagSchema);

module.exports = Flag;