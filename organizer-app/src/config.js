export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const APP_NAME = import.meta.env.VITE_APP_NAME || "Eventify Organizer";
export const CURRENCY = import.meta.env.VITE_CURRENCY || "EGP";

// Role this app serves, used for register and for the UX role check.
export const APP_ROLE = "organizer";
export const OTHER_APP_MESSAGE =
  "This is an attendee account. Please use the Attendee App.";
export const TOKEN_KEY = "eventify_organizer_token";

// Health endpoint lives at the server root (no /api)
export const HEALTH_URL = API_BASE_URL.replace(/\/api\/?$/, "/");
