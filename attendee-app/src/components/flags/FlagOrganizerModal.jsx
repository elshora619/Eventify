import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Select from "../ui/Select";
import Textarea from "../ui/Textarea";
import FormField from "../ui/FormField";
import Alert from "../ui/Alert";
import { useCreateFlag, useMyFlags } from "../../hooks/queries";
import { getErrorMessage } from "../../api/errors";
import { FLAG_REASONS } from "../../utils/status";

// event: populated event with _id, status? and organizer {_id,name} | null
export default function FlagOrganizerModal({ event }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("event_misrepresentation");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const { data: flagsData } = useMyFlags();
  const mutation = useCreateFlag();

  const organizerId = event?.organizer?._id;
  const reasons = ["event_misrepresentation"];
  if (event?.status === "cancelled") reasons.push("event_cancelled_without_notice");

  const alreadyFlagged = (r) =>
    flagsData?.flags?.some((f) => f.event?._id === event._id && f.reportedUser?._id === organizerId && f.reason === r);
  const available = reasons.filter((r) => !alreadyFlagged(r));

  if (!organizerId) {
    return (
      <div>
        <Button variant="secondary" size="sm" disabled>
          <Flag className="h-4 w-4" /> Flag organizer
        </Button>
        <p className="mt-1 text-xs text-slate-500">Organizer information is unavailable for this event.</p>
      </div>
    );
  }
  if (flagsData && available.length === 0) {
    return <p className="text-sm text-slate-500">You have already flagged this organizer.</p>;
  }

  const selected = available.includes(reason) ? reason : available[0];

  const submit = () => {
    setError("");
    const payload = { eventId: event._id, reportedUser: organizerId, reason: selected };
    if (description.trim()) payload.description = description.trim();
    mutation.mutate(payload, {
      onSuccess: () => {
        toast.success("Flag submitted");
        setOpen(false);
        setDescription("");
      },
      onError: (err) => setError(getErrorMessage(err)),
    });
  };

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Flag className="h-4 w-4" /> Flag organizer
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Flag ${event.organizer.name || "organizer"}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} loading={mutation.isPending} disabled={!selected}>Submit flag</Button>
          </>
        }
      >
        <div className="space-y-3">
          {error && <Alert type="error">{error}</Alert>}
          <FormField label="Reason" required>
            <Select value={selected || ""} onChange={(e) => setReason(e.target.value)}>
              {available.map((r) => (
                <option key={r} value={r}>{FLAG_REASONS[r]}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Description (optional)" helper={`${description.length}/1000`}>
            <Textarea value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
        </div>
      </Modal>
    </>
  );
}
