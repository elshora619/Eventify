import api from "./client";

export const getReviews = async (eventId) => (await api.get(`/events/${eventId}/reviews`)).data;
export const getComments = async (eventId) => (await api.get(`/events/${eventId}/comments`)).data;
