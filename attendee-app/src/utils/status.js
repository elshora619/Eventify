// One map for every status badge in the app.
const MAP = {
  event: {
    draft: { label: "Draft", color: "gray" },
    published: { label: "Published", color: "indigo" },
    cancelled: { label: "Cancelled", color: "rose" },
    completed: { label: "Past", color: "slate" },
    past: { label: "Past", color: "slate" },
  },
  booking: {
    confirmed: { label: "Confirmed", color: "emerald" },
    cancelled: { label: "Cancelled", color: "rose" },
    pending: { label: "Pending", color: "amber" },
    failed: { label: "Failed", color: "rose" },
  },
  checkout: {
    simulated_paid: { label: "Paid (simulated)", color: "emerald" },
    refunded: { label: "Refunded (simulated)", color: "sky" },
    pending: { label: "Pending", color: "amber" },
    failed: { label: "Failed", color: "rose" },
  },
  ticket: {
    valid: { label: "Valid", color: "emerald" },
    used: { label: "Checked in", color: "slate" },
    cancelled: { label: "Cancelled", color: "rose" },
  },
  flag: {
    pending: { label: "Pending", color: "amber" },
    reviewed: { label: "Reviewed", color: "sky" },
    resolved: { label: "Resolved", color: "emerald" },
    rejected: { label: "Rejected", color: "slate" },
  },
};

export const getStatusInfo = (kind, value) =>
  MAP[kind]?.[value] || { label: value || "Unknown", color: "gray" };

export const FLAG_REASONS = {
  event_cancelled_without_notice: "Event cancelled without notice",
  event_misrepresentation: "Event misrepresentation",
  attendee_no_show: "Attendee no-show",
};
