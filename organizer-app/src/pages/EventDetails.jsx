import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Pencil, XCircle, Calendar, MapPin } from "lucide-react";
import { useCancelEvent, useMyEvent } from "../hooks/useEvents";
import { displayStatus } from "../utils/eventHelpers";
import { formatDateTime } from "../utils/format";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Tabs from "../components/ui/Tabs";
import StatusBadge from "../components/ui/StatusBadge";
import Skeleton from "../components/ui/Skeleton";
import ErrorState from "../components/ui/ErrorState";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EventNotFound from "../components/events/EventNotFound";
import EventOverview from "../components/events/EventOverview";
import TicketTypesTab from "../components/ticketTypes/TicketTypesTab";
import AttendeesTab from "../components/attendees/AttendeesTab";
import FeedbackTab from "../components/feedback/FeedbackTab";
import AiSummaryTab from "../components/ai/AiSummaryTab";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "tickets", label: "Ticket types" },
  { key: "attendees", label: "Attendees & bookings" },
  { key: "feedback", label: "Feedback" },
  { key: "ai", label: "AI summary" },
];

export default function EventDetails() {
  const { eventId } = useParams();
  const { data: event, isLoading, error, refetch } = useMyEvent(eventId);
  const cancel = useCancelEvent(eventId);
  const [tab, setTab] = useState("overview");
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;
  if (!event) return <EventNotFound />;

  const status = displayStatus(event);
  const locked = event.status === "cancelled" || event.status === "completed";

  const handleCancel = async () => {
    try {
      await cancel.mutateAsync();
      toast.success("Event cancelled");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setConfirmOpen(false);
    }
  };

  const pct = event.capacity ? Math.min(100, Math.round((event.allocatedTicketQuantity / event.capacity) * 100)) : 0;

  return (
    <>
      <PageHeader
        title={event.title}
        actions={
          !locked && (
            <>
              <Link to={`/events/${eventId}/edit`}>
                <Button variant="secondary"><Pencil className="h-4 w-4" /> Edit</Button>
              </Link>
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                <XCircle className="h-4 w-4" /> Cancel event
              </Button>
            </>
          )
        }
      />
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
          <StatusBadge kind="event" value={status} />
          <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" /> {formatDateTime(event.date)}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {event.venue?.name}</span>
        </div>
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>Tickets allocated</span>
            <span className="tabular-nums">{event.allocatedTicketQuantity} / {event.capacity}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </Card>

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-5" />
      {tab === "overview" && <EventOverview event={event} />}
      {tab === "tickets" && <TicketTypesTab event={event} />}
      {tab === "attendees" && <AttendeesTab event={event} />}
      {tab === "feedback" && <FeedbackTab event={event} />}
      {tab === "ai" && <AiSummaryTab event={event} />}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleCancel}
        loading={cancel.isPending}
        title="Cancel this event?"
        confirmLabel="Cancel event"
      >
        <ul className="list-disc space-y-1 pl-5">
          <li>All confirmed bookings will be cancelled and refunded (simulated).</li>
          <li>Valid tickets will be cancelled. Checked-in tickets are kept.</li>
          <li>This cannot be undone.</li>
        </ul>
      </ConfirmDialog>
    </>
  );
}
