import api from "./client";

export const getEventAttendees = async (eventId) =>
  (await api.get(`/events/${eventId}/attendees`)).data;
export const checkInTicket = async (qrCodeToken) =>
  (await api.post("/tickets/check-in", { qrCodeToken })).data;
