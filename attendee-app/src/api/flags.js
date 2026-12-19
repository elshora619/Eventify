import api from "./client";

export const createFlag = async (payload) => (await api.post("/flags", payload)).data;
export const getMyFlags = async () => (await api.get("/flags/my-flags")).data;
