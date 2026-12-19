import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useBooking, useCancelBooking, useMyTickets } from "../hooks/queries";
import { getErrorMessage, getStatus } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import Skeleton from "../components/ui/Skeleton";
import ErrorState from "../components/ui/ErrorState";
import StatusBadge from "../components/ui/StatusBadge";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import FlagOrganizerModal from "../components/flags/FlagOrganizerModal";
import { formatCurrency, formatDateTime } from "../utils/format";
import { hoursUntil } from "../utils/eventHelpers";

export default function BookingDetails() {
  const { bookingId } = useParams();
  const [params] = useSearchParams();
  const [confirm, setConfirm] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const bookingQ = useBooking(bookingId);
  const ticketsQ = useMyTickets();
  const cancel = useCancelBooking();

  if (bookingQ.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (bookingQ.error) {
    return getStatus(bookingQ.error) === 404 || getStatus(bookingQ.error) === 400 ? (
      <div className="py-16 text-center">
        <p className="text-xl font-semibold">Booking not found</p>
        <Link to="/bookings" className="mt-3 inline-block font-medium text-brand-600 hover:underline">Back to my bookings</Link>
      </div>
    ) : (
      <ErrorState message={getErrorMessage(bookingQ.error)} onRetry={bookingQ.refetch} />
    );
  }

  const booking = bookingQ.data;
  const event = booking.event;
  const tickets = (ticketsQ.data?.tickets || []).filter((t) => t.booking?._id === booking._id);
  const hasUsed = tickets.some((t) => t.status === "used");

  let cancelReason = "";
  if (booking.status !== "confirmed") cancelReason = "This booking is not active.";
  else if (!event) cancelReason = "The event is no longer available.";
  else if (hoursUntil(event.date) <= 24) cancelReason = "Cancellation is only possible more than 24 hours before the event.";
  else if (hasUsed) cancelReason = "A ticket from this booking was already checked in.";

  const doCancel = () => {
    setCancelError("");
    cancel.mutate(booking._id, {
      onSuccess: () => {
        toast.success("Booking cancelled and refunded (simulated)");
        setConfirm(false);
      },
      onError: (err) => {
        setCancelError(getErrorMessage(err));
        setConfirm(false);
      },
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Booking details" description={event?.title || "Event no longer available"} />
      {params.get("new") && (
        <Alert type="success">
          <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Booking confirmed! Your tickets are ready.</span>
        </Alert>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge kind="booking" value={booking.status} />
          <StatusBadge kind="checkout" value={booking.checkoutStatus} />
          <span className="text-sm text-slate-500">Booked {formatDateTime(booking.createdAt)}</span>
        </div>
        {event && (
          <p className="text-sm text-slate-600">
            {formatDateTime(event.date)} · {event.venue?.name}
          </p>
        )}
        <ul className="divide-y divide-slate-100">
          {booking.items.map((i) => (
            <li key={i.ticketType?._id || i._id} className="flex justify-between py-2 text-sm">
              <span>{i.ticketType?.name || "Ticket"} × {i.quantity} <span className="text-slate-400">@ {formatCurrency(i.unitPrice)}</span></span>
              <span className="tabular-nums">{formatCurrency(i.unitPrice * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-slate-200 pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatCurrency(booking.totalAmount)}</span>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Tickets ({tickets.length})</h2>
          <Link to="/tickets" className="text-sm font-medium text-brand-600 hover:underline">View my tickets / QR codes</Link>
        </div>
        {tickets.map((t) => (
          <div key={t._id} className="flex items-center justify-between text-sm">
            <span>{t.ticketType?.name}</span>
            <StatusBadge kind="ticket" value={t.status} />
          </div>
        ))}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Cancellation</h2>
        <p className="text-sm text-slate-500">Cancellation is possible until 24 hours before the event and only if no ticket has been checked in.</p>
        {cancelError && <Alert type="error">{cancelError}</Alert>}
        {cancelReason ? (
          <p className="text-sm text-slate-600">{cancelReason}</p>
        ) : (
          <Button variant="danger" onClick={() => setConfirm(true)}>Cancel booking</Button>
        )}
      </Card>

      {event && (
        <Card className="space-y-2 p-5">
          <h2 className="font-semibold">Report a problem</h2>
          <FlagOrganizerModal event={event} />
        </Card>
      )}

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={doCancel} loading={cancel.isPending} title="Cancel this booking?" confirmLabel="Cancel booking">
        Your tickets will be cancelled and the simulated payment refunded. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}
