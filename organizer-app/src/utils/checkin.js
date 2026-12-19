// Turn an API outcome into a distinct, understandable result
export const classifyCheckIn = (status, message) => {
  const m = (message || "").toLowerCase();
  if (status === 404) return { type: "error", title: "Invalid QR code" };
  if (status === 403) return { type: "error", title: "Not your event" };
  if (m.includes("event has been cancelled")) return { type: "error", title: "Event cancelled" };
  if (m.includes("cancelled")) return { type: "error", title: "Cancelled ticket" };
  if (m.includes("used") || m.includes("already been checked in")) return { type: "warning", title: "Already used" };
  return { type: "error", title: "Check-in failed" };
};
