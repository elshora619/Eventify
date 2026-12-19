import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useCreateEvent } from "../hooks/useEvents";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Alert from "../components/ui/Alert";
import EventForm from "../components/events/EventForm";

export default function EventCreate() {
  const navigate = useNavigate();
  const create = useCreateEvent();

  const onSubmit = async (payload) => {
    const data = await create.mutateAsync(payload);
    toast.success("Event created as Draft");
    navigate(`/events/${data.event._id}`);
  };

  return (
    <>
      <PageHeader title="Create event" />
      <Alert type="info" className="mb-4">
        New events are created as <strong>Draft</strong>. Publishing is handled in the database.
      </Alert>
      <Card className="p-5">
        <EventForm mode="create" onSubmit={onSubmit} submitLabel="Create event" onCancel={() => navigate("/events")} />
      </Card>
    </>
  );
}
