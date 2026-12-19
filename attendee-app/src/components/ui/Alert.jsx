const styles = {
  error: "border-rose-200 bg-rose-50 text-rose-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export default function Alert({ type = "info", className = "", children }) {
  return (
    <div role={type === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2 text-sm ${styles[type]} ${className}`}>
      {children}
    </div>
  );
}
