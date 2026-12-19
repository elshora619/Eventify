import { CURRENCY } from "../config";

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const dateTimeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatDate = (value) => (value ? dateFmt.format(new Date(value)) : "—");
export const formatDateTime = (value) => (value ? dateTimeFmt.format(new Date(value)) : "—");

export const formatCurrency = (amount) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

// <input type="datetime-local"> value -> ISO string (UTC)
export const toISOFromLocalInput = (local) => (local ? new Date(local).toISOString() : "");

// ISO string -> value usable by <input type="datetime-local"> (local time)
export const toLocalInputFromISO = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
