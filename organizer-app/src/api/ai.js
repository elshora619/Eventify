import api from "./client";

// Backend allows up to ~30s for Gemini; the default 15s client timeout is too short.
export const summarizeComments = async (eventId) =>
  (await api.post(`/events/${eventId}/ai-summary`, undefined, { timeout: 45000 })).data;
