import api from "./client";

export const getMyTickets = async () => (await api.get("/tickets/my-tickets")).data;
