import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import EmptyState from "../ui/EmptyState";
import Button from "../ui/Button";

export default function EventNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Event not found"
      description="It doesn't exist or it belongs to another organizer."
      action={<Link to="/events"><Button variant="secondary">Back to events</Button></Link>}
    />
  );
}
