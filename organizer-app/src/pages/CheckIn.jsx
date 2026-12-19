import { useCallback, useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import { useCheckIn } from "../hooks/useAttendees";
import { getErrorMessage, getStatus } from "../api/errors";
import { formatDateTime } from "../utils/format";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Alert from "../components/ui/Alert";
import CheckInResult from "../components/checkin/CheckInResult";
import { classifyCheckIn } from "../utils/checkin";

export default function CheckIn() {
  const checkIn = useCheckIn();
  const [paused, setPaused] = useState(false);
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [cameraError, setCameraError] = useState("");
  const lastToken = useRef({ value: "", at: 0 });

  const submit = useCallback(
    async (raw) => {
      const value = raw.trim();
      if (!value) return;
      let next;
      try {
        const data = await checkIn.mutateAsync(value);
        next = {
          type: "success",
          title: "Checked in",
          message: data.message,
          eventTitle: data.ticket.event,
          checkedInAt: data.ticket.checkedInAt,
        };
      } catch (err) {
        const message = getErrorMessage(err);
        next = { ...classifyCheckIn(getStatus(err), message), message };
      }
      setResult(next);
      setHistory((h) => [{ ...next, token: value, at: new Date().toISOString() }, ...h].slice(0, 10));
    },
    [checkIn],
  );

  const handleScan = (codes) => {
    const value = codes?.[0]?.rawValue;
    if (!value || checkIn.isPending) return;
    // Ignore a repeat of the same token within the pause window
    const now = Date.now();
    if (lastToken.current.value === value && now - lastToken.current.at < 2000) return;
    lastToken.current = { value, at: now };
    setPaused(true);
    submit(value);
    setTimeout(() => setPaused(false), 2000);
  };

  const handleManual = (e) => {
    e.preventDefault();
    submit(token);
    setToken("");
  };

  return (
    <>
      <PageHeader title="QR check-in" description="Scan an attendee's ticket QR code, or paste the token manually." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Card className="overflow-hidden p-3">
            {cameraError ? (
              <Alert type="warning">
                {cameraError} Use the manual token field instead. (Camera access needs HTTPS or localhost.)
              </Alert>
            ) : (
              <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-lg bg-slate-900">
                <Scanner
                  onScan={handleScan}
                  onError={(err) => setCameraError(err?.message || "Camera unavailable.")}
                  paused={paused}
                  constraints={{ facingMode: "environment" }}
                />
              </div>
            )}
          </Card>
          <Card className="p-4">
            <form onSubmit={handleManual} className="flex gap-2">
              <Input
                placeholder="Paste QR token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                aria-label="QR token"
              />
              <Button type="submit" loading={checkIn.isPending} disabled={!token.trim()}>
                Check in
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-4">
          {result ? <CheckInResult result={result} /> : <Alert type="info">Results appear here.</Alert>}
          <Card className="p-4">
            <h2 className="mb-2 text-sm font-semibold">Session history (last 10)</h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No check-ins yet this session.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {history.map((h, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0 truncate">
                      <span className={h.type === "success" ? "text-emerald-600" : h.type === "warning" ? "text-amber-600" : "text-rose-600"}>
                        {h.title}
                      </span>
                      {h.eventTitle && <span className="text-slate-500"> · {h.eventTitle}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{formatDateTime(h.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
