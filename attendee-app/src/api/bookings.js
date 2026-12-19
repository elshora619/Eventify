import api from "./client";

export const createBooking = async (payload) => (await api.post("/bookings", payload)).data;
export const getMyBookings = async () => (await api.get("/bookings/my-bookings")).data;
export const getBooking = async (id) => (await api.get(`/bookings/${id}`)).data.booking;
export const cancelBooking = async (id) => (await api.patch(`/bookings/${id}/cancel`)).data;
