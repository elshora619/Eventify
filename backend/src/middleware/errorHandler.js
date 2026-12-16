// Handles requests that did not match any route
const notFound = (req, res) => {
    return res.status(404).json({
        message: "Route not found"
    });
};

// Last-resort error handler. Controllers keep their own specific
// messages; this only covers errors that were not handled there
// (malformed JSON, invalid ObjectIds, duplicate keys, ...).
// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, next) => {
    // Malformed JSON body, oversized body, unsupported charset...
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({
            message: "Invalid JSON in request body"
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            message: "Request body is too large"
        });
    }

    if (error.name === "CastError") {
        return res.status(400).json({
            message: `Invalid ${error.path === "_id" ? "ID" : error.path}`
        });
    }

    if (error.name === "ValidationError") {
        return res.status(400).json({
            message: error.message
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            message: "A record with these details already exists"
        });
    }

    // Other client errors raised by Express/body-parser
    if (error.status >= 400 && error.status < 500 && error.expose) {
        return res.status(error.status).json({
            message: error.message
        });
    }

    console.error("Unhandled Error:", error);

    return res.status(500).json({
        message: "Internal server error"
    });
};

module.exports = {
    notFound,
    errorHandler
};
