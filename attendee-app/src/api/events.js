import api from "./client";

// params: { q, category, from, to, page, limit } — empty values are dropped
export const getPublishedEvents = async (params = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  return (await api.get("/events", { params: clean })).data;
};

export const getEvent = async (id) => (await api.get(`/events/${id}`)).data.event;
