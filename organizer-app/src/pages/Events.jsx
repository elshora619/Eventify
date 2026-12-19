import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarPlus, CalendarDays } from "lucide-react";
import { useMyEvents } from "../hooks/useEvents";
import { displayStatus } from "../utils/eventHelpers";
import { formatDateTime } from "../utils/format";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Tabs from "../components/ui/Tabs";
import Table from "../components/ui/Table";
import StatusBadge from "../components/ui/StatusBadge";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";

const TABS = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "published", label: "Published" },
  { key: "cancelled", label: "Cancelled" },
  { key: "past", label: "Past" },
];

export default function Events() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("all");
  const { data, isLoading, error, refetch } = useMyEvents();
  const events = useMemo(() => data?.events || [], [data]);

  const counts = useMemo(() => {
    const c = { all: events.length, draft: 0, published: 0, cancelled: 0, past: 0 };
    events.forEach((e) => (c[displayStatus(e)] += 1));
    return c;
  }, [events]);

  const rows = events.filter((e) => tab === "all" || displayStatus(e) === tab);

  const columns = [
    {
      key: "title",
      header: "Event",
      render: (e) => (
        <Link to={`/events/${e._id}`} className="font-medium text-brand-700 hover:underline" onClick={(ev) => ev.stopPropagation()}>
          {e.title}
        </Link>
      ),
    },
    { key: "date", header: "Date", render: (e) => formatDateTime(e.date) },
    { key: "status", header: "Status", render: (e) => <StatusBadge kind="event" value={displayStatus(e)} /> },
    {
      key: "capacity",
      header: "Allocated / Capacity",
      render: (e) => <span className="tabular-nums">{e.allocatedTicketQuantity} / {e.capacity}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="My events"
        actions={
          <Link to="/events/new">
            <Button><CalendarPlus className="h-4 w-4" /> New event</Button>
          </Link>
        }
      />
      <Tabs
        className="mb-4"
        tabs={TABS.map((t) => ({ ...t, count: counts[t.key] }))}
        value={tab}
        onChange={setTab}
      />
      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={events.length === 0 ? "No events yet" : "No events in this tab"}
          description={events.length === 0 ? "Create your first event to get started." : undefined}
          action={
            events.length === 0 && (
              <Link to="/events/new"><Button>Create your first event</Button></Link>
            )
          }
        />
      ) : (
        <Table columns={columns} rows={rows} onRowClick={(e) => navigate(`/events/${e._id}`)} />
      )}
    </>
  );
}
