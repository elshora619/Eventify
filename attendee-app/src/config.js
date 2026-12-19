export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const APP_NAME = import.meta.env.VITE_APP_NAME || "Eventify";
export const CURRENCY = import.meta.env.VITE_CURRENCY || "EGP";

// Role this app serves, used for register and for the UX role check.
export const APP_ROLE = "attendee";
export const OTHER_APP_MESSAGE =
  "This is an organizer account. Please use the Organizer App.";
export const TOKEN_KEY = "eventify_attendee_token";

// Health endpoint lives at the server root (no /api)
export const HEALTH_URL = API_BASE_URL.replace(/\/api\/?$/, "/");
