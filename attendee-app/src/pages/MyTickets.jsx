import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Maximize2, Ticket } from "lucide-react";
import { useMyTickets } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Tabs from "../components/ui/Tabs";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import StatusBadge from "../components/ui/StatusBadge";
import { formatCurrency, formatDateTime } from "../utils/format";

function TicketCard({ ticket, onShowQr }) {
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="space-y-1">
        <p className="font-medium text-slate-900">{ticket.ticketType?.name}</p>
        <p className="text-sm text-slate-500 tabular-nums">{formatCurrency(ticket.ticketType?.price)}</p>
        <StatusBadge kind="ticket" value={ticket.status} />
        {ticket.checkedInAt && <p className="text-xs text-slate-500">Checked in {formatDateTime(ticket.checkedInAt)}</p>}
      </div>
      {ticket.status === "valid" && ticket.qrCodeToken && (
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-lg border border-slate-200 bg-white p-2">
            <QRCodeSVG value={ticket.qrCodeToken} size={120} />
          </div>
          <Button variant="secondary" size="sm" onClick={() => onShowQr(ticket)}>
            <Maximize2 className="h-4 w-4" /> Show full screen
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function MyTickets() {
  const { data, isLoading, error, refetch } = useMyTickets();
  const [tab, setTab] = useState("valid");
  const [qr, setQr] = useState(null);

  const all = data?.tickets || [];
  const filtered = all.filter((t) => t.status === tab);
  const groups = Object.values(
    filtered.reduce((acc, t) => {
      const id = t.event?._id || "unknown";
      (acc[id] ||= { event: t.event, tickets: [] }).tickets.push(t);
      return acc;
    }, {}),
  );
  const count = (s) => all.filter((t) => t.status === s).length;

  return (
    <>
      <PageHeader title="My Tickets" />
      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : all.length === 0 ? (
        <EmptyState icon={Ticket} title="No tickets yet" action={<Link to="/" className="font-medium text-brand-600 hover:underline">Browse events</Link>} />
      ) : (
        <div className="space-y-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "valid", label: "Valid", count: count("valid") },
              { key: "used", label: "Used", count: count("used") },
              { key: "cancelled", label: "Cancelled", count: count("cancelled") },
            ]}
          />
          {groups.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No {tab} tickets.</p>
          ) : (
            groups.map((g) => (
              <section key={g.event?._id || "unknown"} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold">{g.event?.title || "Event"}</h2>
                  <span className="text-sm text-slate-500">{g.event && formatDateTime(g.event.date)}</span>
                  {g.event && <Link to={`/my-events/${g.event._id}`} className="text-sm font-medium text-brand-600 hover:underline">Event page & feedback</Link>}
                </div>
                {g.tickets.map((t) => <TicketCard key={t._id} ticket={t} onShowQr={setQr} />)}
              </section>
            ))
          )}
        </div>
      )}
      <Modal open={!!qr} onClose={() => setQr(null)} title={qr?.ticketType?.name || "Ticket"} size="sm">
        {qr && (
          <div className="flex flex-col items-center gap-3">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={qr.qrCodeToken} size={256} />
            </div>
            <p className="text-sm text-slate-500">{qr.event?.title}</p>
          </div>
        )}
      </Modal>
    </>
  );
}
