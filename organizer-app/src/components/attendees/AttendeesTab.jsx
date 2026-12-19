import { useMemo, useState } from "react";
import { Flag, Users } from "lucide-react";
import { useAttendees } from "../../hooks/useAttendees";
import { useMyFlags } from "../../hooks/useFlags";
import { isPast } from "../../utils/eventHelpers";
import { formatCurrency, formatDateTime } from "../../utils/format";
import { getErrorMessage } from "../../api/errors";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Select from "../ui/Select";
import Badge from "../ui/Badge";
import Tabs from "../ui/Tabs";
import Table from "../ui/Table";
import StatusBadge from "../ui/StatusBadge";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";
import ErrorState from "../ui/ErrorState";
import FlagNoShowModal from "../flags/FlagNoShowModal";

export default function AttendeesTab({ event }) {
  const { data, isLoading, error, refetch } = useAttendees(event._id);
  const { data: flagsData } = useMyFlags();
  const [view, setView] = useState("tickets");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [flagTarget, setFlagTarget] = useState(null);

  const rows = useMemo(() => data?.attendees || [], [data]);

  const ticketRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (statusFilter === "all" || r.ticketStatus === statusFilter) &&
        (!q || r.attendee?.name?.toLowerCase().includes(q) || r.attendee?.email?.toLowerCase().includes(q)),
    );
  }, [rows, search, statusFilter]);

  // Bookings are derived by grouping ticket rows by booking id (F10)
  const bookings = useMemo(() => {
    const map = new Map();
    ticketRows.forEach((r) => {
      const id = r.booking?._id;
      if (!id) return;
      if (!map.has(id)) map.set(id, { _id: id, attendee: r.attendee, booking: r.booking, tickets: [] });
      map.get(id).tickets.push(r);
    });
    return [...map.values()];
  }, [ticketRows]);

  const attendeesWithUsedTicket = useMemo(
    () => new Set(rows.filter((r) => r.ticketStatus === "used").map((r) => r.attendee?._id)),
    [rows],
  );

  const alreadyFlagged = (attendeeId) =>
    (flagsData?.flags || []).some(
      (f) =>
        f.event?._id === event._id &&
        f.reportedUser?._id === attendeeId &&
        f.reason === "attendee_no_show",
    );

  const canFlag = (b) =>
    isPast(event) &&
    b.booking.status === "confirmed" &&
    !attendeesWithUsedTicket.has(b.attendee?._id);

  const ticketColumns = [
    { key: "name", header: "Attendee", render: (r) => <div><div className="font-medium">{r.attendee?.name}</div><div className="text-xs text-slate-500">{r.attendee?.email}</div></div> },
    { key: "type", header: "Ticket type", render: (r) => r.ticketType?.name },
    { key: "ticketStatus", header: "Ticket", render: (r) => <StatusBadge kind="ticket" value={r.ticketStatus} /> },
    { key: "checkedInAt", header: "Checked in", render: (r) => formatDateTime(r.checkedInAt) },
    { key: "booking", header: "Booking", render: (r) => <StatusBadge kind="booking" value={r.booking?.status} /> },
  ];

  const bookingColumns = [
    { key: "name", header: "Attendee", render: (b) => <div><div className="font-medium">{b.attendee?.name}</div><div className="text-xs text-slate-500">{b.attendee?.email}</div></div> },
    { key: "count", header: "Tickets", render: (b) => b.tickets.length },
    { key: "total", header: "Total", render: (b) => formatCurrency(b.booking.totalAmount) },
    { key: "status", header: "Booking", render: (b) => <StatusBadge kind="booking" value={b.booking.status} /> },
    { key: "pay", header: "Payment", render: (b) => <StatusBadge kind="checkout" value={b.booking.checkoutStatus} /> },
    { key: "checked", header: "Checked in", render: (b) => `${b.tickets.filter((t) => t.ticketStatus === "used").length}/${b.tickets.length}` },
    {
      key: "actions",
      header: "",
      render: (b) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          {alreadyFlagged(b.attendee?._id) ? (
            <Badge color="amber">Flagged</Badge>
          ) : canFlag(b) ? (
            <Button size="sm" variant="secondary" onClick={() => setFlagTarget(b)}>
              <Flag className="h-3.5 w-3.5" /> Flag no-show
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const selected = bookings.find((b) => b._id === expanded);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          tabs={[{ key: "tickets", label: "Tickets" }, { key: "bookings", label: "Bookings" }]}
          value={view}
          onChange={setView}
        />
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
            <option value="all">All tickets</option>
            <option value="valid">Valid</option>
            <option value="used">Checked in</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>
      {view === "bookings" && <p className="text-xs text-slate-500">Derived from the attendee list.</p>}

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : (view === "tickets" ? ticketRows : bookings).length === 0 ? (
        <EmptyState icon={Users} title="No attendees found" description="Tickets appear here once attendees book this event." />
      ) : view === "tickets" ? (
        <Table columns={ticketColumns} rows={ticketRows} rowKey={(r) => r.ticketId} />
      ) : (
        <>
          <Table
            columns={bookingColumns}
            rows={bookings}
            onRowClick={(b) => setExpanded(expanded === b._id ? null : b._id)}
          />
          {selected && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-semibold">Booking details — {selected.attendee?.name}</h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {selected.tickets.map((t) => (
                  <li key={t.ticketId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{t.ticketType?.name} · {formatCurrency(t.ticketType?.price)}</span>
                    <span className="flex items-center gap-2">
                      {t.checkedInAt && <span className="text-xs text-slate-500">{formatDateTime(t.checkedInAt)}</span>}
                      <StatusBadge kind="ticket" value={t.ticketStatus} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <FlagNoShowModal event={event} target={flagTarget} onClose={() => setFlagTarget(null)} />
    </div>
  );
}
