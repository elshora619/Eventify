const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
    {
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
            index: true
        },
        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        content: {
            type: String,
            required: [true, "Comment content is required"],
            trim: true,
            minlength: 1,
            maxlength: 1000
        }
    },
    { timestamps: true }
);

commentSchema.index({ event: 1, createdAt: -1 });

const Comment = mongoose.model("Comment", commentSchema);

module.exports = Comment;