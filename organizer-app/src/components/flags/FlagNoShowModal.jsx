import { useState } from "react";
import { toast } from "sonner";
import { useCreateFlag } from "../../hooks/useFlags";
import { getErrorMessage } from "../../api/errors";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Textarea from "../ui/Textarea";
import FormField from "../ui/FormField";
import Alert from "../ui/Alert";

export default function FlagNoShowModal({ event, target, onClose }) {
  const create = useCreateFlag();
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const close = () => {
    setDescription("");
    setError("");
    onClose();
  };

  const submit = async () => {
    setError("");
    try {
      const body = { eventId: event._id, reportedUser: target.attendee._id, reason: "attendee_no_show" };
      if (description.trim()) body.description = description.trim();
      await create.mutateAsync(body);
      toast.success("No-show flag submitted");
      close();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal
      open={!!target}
      onClose={close}
      title="Flag attendee as no-show"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={create.isPending}>Cancel</Button>
          <Button onClick={submit} loading={create.isPending}>Submit flag</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <Alert type="error">{error}</Alert>}
        <p className="text-sm text-slate-600">
          Flag <strong>{target?.attendee?.name}</strong> for not attending <strong>{event.title}</strong>.
        </p>
        <FormField label="Description" helper="Optional, up to 1000 characters">
          <Textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}
