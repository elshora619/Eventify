import { Link, useParams } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { useMyBookings, useMyTickets, useReviews } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Alert from "../components/ui/Alert";
import Skeleton from "../components/ui/Skeleton";
import ErrorState from "../components/ui/ErrorState";
import StarRating from "../components/ui/StarRating";
import RatingSummary from "../components/feedback/RatingSummary";
import CommentList from "../components/feedback/CommentList";
import { RatingForm, CommentForm } from "../components/feedback/FeedbackForms";
import FlagOrganizerModal from "../components/flags/FlagOrganizerModal";
import { formatDateTime } from "../utils/format";

export default function AttendedEvent() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const ticketsQ = useMyTickets();
  const bookingsQ = useMyBookings();
  const reviewsQ = useReviews(eventId);

  if (ticketsQ.isLoading || bookingsQ.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (ticketsQ.error) return <ErrorState message={getErrorMessage(ticketsQ.error)} onRetry={ticketsQ.refetch} />;

  const myTickets = ticketsQ.data.tickets.filter((t) => t.event?._id === eventId);
  if (myTickets.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-xl font-semibold">No tickets for this event</p>
        <Link to="/tickets" className="mt-3 inline-block font-medium text-brand-600 hover:underline">Back to my tickets</Link>
      </div>
    );
  }

  // Ticket data has no event status; the booking data does.
  const bookingEvent = bookingsQ.data?.bookings.find((b) => b.event?._id === eventId)?.event;
  const event = { ...myTickets[0].event, status: bookingEvent?.status };
  const canFeedback = myTickets.some((t) => t.status === "used");
  const myReview = reviewsQ.data?.reviews.find((r) => r.attendee?._id === user?.id);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title={event.title} />
      <Card className="space-y-1.5 p-4 text-sm text-slate-600">
        <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> {formatDateTime(event.date)}</p>
        <p className="flex items-center gap-2"><MapPin className="h-4 w-4" /> {event.venue?.name}</p>
        <p>Organizer: {event.organizer?.name || "Unknown"}</p>
      </Card>

      <RatingSummary eventId={eventId} />

      {canFeedback ? (
        myReview ? (
          <Card className="flex items-center gap-2 p-4 text-sm">You rated <StarRating value={myReview.rating} /></Card>
        ) : reviewsQ.data ? (
          <RatingForm eventId={eventId} />
        ) : null
      ) : (
        <Alert type="info">Rating and commenting are available after you are checked in at the event.</Alert>
      )}
      {canFeedback && <CommentForm eventId={eventId} />}

      <CommentList eventId={eventId} />

      <Card className="space-y-2 p-4">
        <h2 className="font-semibold">Report a problem</h2>
        <FlagOrganizerModal event={event} />
      </Card>
    </div>
  );
}
