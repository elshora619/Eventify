import api from "./client";

export const getComments = async (eventId) => (await api.get(`/events/${eventId}/comments`)).data;
export const createComment = async (eventId, content) =>
  (await api.post(`/events/${eventId}/comments`, { content })).data;
