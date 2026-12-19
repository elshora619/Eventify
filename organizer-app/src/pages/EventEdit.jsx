import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useMyEvent, useUpdateEvent } from "../hooks/useEvents";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Alert from "../components/ui/Alert";
import Skeleton from "../components/ui/Skeleton";
import ErrorState from "../components/ui/ErrorState";
import EventForm from "../components/events/EventForm";
import EventNotFound from "../components/events/EventNotFound";

export default function EventEdit() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { data: event, isLoading, error, refetch } = useMyEvent(eventId);
  const update = useUpdateEvent(eventId);

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;
  if (!event) return <EventNotFound />;

  if (event.status === "cancelled" || event.status === "completed") {
    return (
      <>
        <PageHeader title="Edit event" />
        <Alert type="warning">
          Cancelled or completed events cannot be updated.{" "}
          <Link to={`/events/${eventId}`} className="font-medium underline">Back to event</Link>
        </Alert>
      </>
    );
  }

  const onSubmit = async (payload) => {
    await update.mutateAsync(payload);
    toast.success("Event updated");
    navigate(`/events/${eventId}`);
  };

  return (
    <>
      <PageHeader title={`Edit: ${event.title}`} />
      <Card className="p-5">
        <EventForm
          mode="edit"
          event={event}
          onSubmit={onSubmit}
          submitLabel="Save changes"
          onCancel={() => navigate(`/events/${eventId}`)}
        />
      </Card>
    </>
  );
}
