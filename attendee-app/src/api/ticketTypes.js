import api from "./client";

export const getAvailableTicketTypes = async (eventId) =>
  (await api.get(`/events/${eventId}/available-ticket-types`)).data;
