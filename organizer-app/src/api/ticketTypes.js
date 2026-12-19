import api from "./client";

export const getTicketTypes = async (eventId) =>
  (await api.get(`/events/${eventId}/ticket-types`)).data;
export const createTicketType = async (eventId, payload) =>
  (await api.post(`/events/${eventId}/ticket-types`, payload)).data;
