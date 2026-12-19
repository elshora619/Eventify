import api from "./client";

export const getDashboard = async () => (await api.get("/organizer/dashboard")).data;
