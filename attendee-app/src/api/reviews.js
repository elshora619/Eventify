import api from "./client";

export const getReviews = async (eventId) => (await api.get(`/events/${eventId}/reviews`)).data;
export const createReview = async (eventId, rating) =>
  (await api.post(`/events/${eventId}/reviews`, { rating })).data;
