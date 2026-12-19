import api from "./client";

export const getMyEvents = async () => (await api.get("/events/my-events")).data;
export const createEvent = async (payload) => (await api.post("/events", payload)).data;
export const updateEvent = async (id, payload) => (await api.put(`/events/${id}`, payload)).data;
export const cancelEvent = async (id) => (await api.patch(`/events/${id}/cancel`)).data;
