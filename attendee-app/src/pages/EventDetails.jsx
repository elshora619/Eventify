import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CalendarDays, MapPin, User } from "lucide-react";
import { useAvailableTicketTypes, usePublicEvent } from "../hooks/queries";
import { useAuth } from "../auth/useAuth";
import { getErrorMessage, getStatus } from "../api/errors";
import EventImage from "../components/events/EventImage";
import TicketSelector from "../components/events/TicketSelector";
import RatingSummary from "../components/feedback/RatingSummary";
import CommentList from "../components/feedback/CommentList";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Skeleton from "../components/ui/Skeleton";
import ErrorState from "../components/ui/ErrorState";
import Alert from "../components/ui/Alert";
import { formatCurrency, formatDateTime } from "../utils/format";

function NotAvailable() {
  return (
    <div className="py-16 text-center">
      <p className="text-xl font-semibold">Event not found</p>
      <p className="mt-1 text-slate-500">This event is unavailable, has ended, or does not exist.</p>
      <Link to="/" className="mt-4 inline-block font-medium text-brand-600 hover:underline">Browse events</Link>
    </div>
  );
}

export default function EventDetails() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { status } = useAuth();
  const [quantities, setQuantities] = useState({});
  const eventQ = usePublicEvent(eventId);
  const ttQ = useAvailableTicketTypes(eventId);

  if (eventQ.isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (eventQ.error) {
    return [400, 404].includes(getStatus(eventQ.error)) ? (
      <NotAvailable />
    ) : (
      <ErrorState message={getErrorMessage(eventQ.error)} onRetry={eventQ.refetch} />
    );
  }

  const event = eventQ.data;
  const types = ttQ.data?.ticketTypes || [];
  const items = types
    .filter((t) => (quantities[t._id] || 0) > 0)
    .map((t) => ({ ticketType: t._id, name: t.name, price: t.price, quantity: quantities[t._id] }));
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);

  const checkout = () => {
    const state = { eventId: event._id, eventTitle: event.title, items };
    if (status !== "authenticated") {
      navigate("/login", { state: { from: { pathname: "/checkout", search: "", state } } });
      return;
    }
    navigate("/checkout", { state });
  };

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <EventImage event={event} className="max-h-96" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div>
            <Badge color="indigo">{event.category}</Badge>
            <h1 className="mt-2 text-3xl font-bold">{event.title}</h1>
            <div className="mt-3 space-y-1.5 text-sm text-slate-600">
              <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> {formatDateTime(event.date)}</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4" /> {event.venue?.name} — {event.venue?.address}</p>
              <p className="flex items-center gap-2"><User className="h-4 w-4" /> Organized by {event.organizer?.name || "Unknown"}</p>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-slate-700">{event.description}</p>
          </div>
          <RatingSummary eventId={eventId} />
          <CommentList eventId={eventId} />
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="space-y-4 p-4">
            <h2 className="text-lg font-semibold">Tickets</h2>
            {ttQ.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : ttQ.error ? (
              <Alert type="warning">{getErrorMessage(ttQ.error)}</Alert>
            ) : types.length === 0 ? (
              <Alert type="info">Sold out — no tickets are currently available.</Alert>
            ) : (
              <TicketSelector ticketTypes={types} quantities={quantities} onChange={setQuantities} />
            )}
            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-600">{count} ticket{count === 1 ? "" : "s"}</span>
              <span className="text-lg font-semibold tabular-nums">{formatCurrency(total)}</span>
            </div>
            <p className="text-xs text-slate-400">Estimated total — the final amount is calculated by the server.</p>
            <Button className="w-full" disabled={count === 0} onClick={checkout}>Continue to checkout</Button>
            {location.state?.notice && <Alert type="info">{location.state.notice}</Alert>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
