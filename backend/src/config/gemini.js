const { GoogleGenAI } = require("@google/genai");

let client = null;

// Create the Gemini client on first use. A missing key or an SDK problem
// must only affect the AI endpoint, never the rest of the API.
const getGeminiClient = () => {
    if (!process.env.GEMINI_API_KEY) {
        const error = new Error("GEMINI_API_KEY is not configured");
        error.code = "GEMINI_NOT_CONFIGURED";
        throw error;
    }

    if (!client) {
        client = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });
    }

    return client;
};

module.exports = getGeminiClient;
