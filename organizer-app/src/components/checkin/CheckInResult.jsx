import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { formatDateTime } from "../../utils/format";

const STYLES = {
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", icon: CheckCircle2, color: "text-emerald-600" },
  warning: { box: "border-amber-200 bg-amber-50 text-amber-900", icon: AlertTriangle, color: "text-amber-600" },
  error: { box: "border-rose-200 bg-rose-50 text-rose-900", icon: XCircle, color: "text-rose-600" },
};

export default function CheckInResult({ result }) {
  if (!result) return null;
  const s = STYLES[result.type];
  const Icon = s.icon;
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 ${s.box}`} role="status">
      <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${s.color}`} />
      <div className="min-w-0">
        <p className="font-semibold">{result.title}</p>
        <p className="text-sm">{result.message}</p>
        {result.eventTitle && <p className="mt-1 text-sm">Event: <strong>{result.eventTitle}</strong></p>}
        {result.checkedInAt && <p className="text-sm">Checked in at {formatDateTime(result.checkedInAt)}</p>}
      </div>
    </div>
  );
}
