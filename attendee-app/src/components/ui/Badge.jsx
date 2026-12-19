const colors = {
  gray: "bg-slate-100 text-slate-700",
  indigo: "bg-indigo-100 text-indigo-700",
  rose: "bg-rose-100 text-rose-700",
  emerald: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  sky: "bg-sky-100 text-sky-700",
  slate: "bg-slate-200 text-slate-700",
};

export default function Badge({ color = "gray", className = "", children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${colors[color] || colors.gray} ${className}`}
    >
      {children}
    </span>
  );
}
