export const isPast = (event) => !!event?.date && new Date(event.date) < new Date();

export const hoursUntil = (date) => (new Date(date).getTime() - Date.now()) / 36e5;

// Status shown to the user: "completed" is never set by the backend,
// so published events whose date has passed are labelled Past.
export const displayStatus = (event) => {
  if (!event) return "draft";
  if (event.status === "cancelled" || event.status === "draft") return event.status;
  if (event.status === "completed" || isPast(event)) return "past";
  return event.status;
};
