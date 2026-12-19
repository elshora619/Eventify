import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Ticket } from "lucide-react";
import { useCreateTicketType, useTicketTypes } from "../../hooks/useTicketTypes";
import { formatCurrency } from "../../utils/format";
import { getErrorMessage } from "../../api/errors";
import Button from "../ui/Button";
import Input from "../ui/Input";
import FormField from "../ui/FormField";
import Alert from "../ui/Alert";
import Modal from "../ui/Modal";
import Table from "../ui/Table";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";
import ErrorState from "../ui/ErrorState";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50, "Name must be at most 50 characters"),
  price: z.coerce.number({ error: "Price must be a number" }).min(0, "Price cannot be negative"),
  totalQuantity: z.coerce
    .number({ error: "Quantity must be a number" })
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
});

function CreateTicketTypeModal({ open, onClose, eventId, remaining }) {
  const create = useCreateTicketType(eventId);
  const [pending, setPending] = useState(null); // values awaiting confirmation
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: "", price: "", totalQuantity: "" } });

  const close = () => {
    reset();
    setPending(null);
    setServerError("");
    onClose();
  };

  const confirm = async () => {
    setServerError("");
    try {
      await create.mutateAsync(pending);
      toast.success("Ticket type created");
      close();
    } catch (err) {
      setServerError(getErrorMessage(err));
      setPending(null); // back to the form so the user can fix it
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={pending ? "Confirm ticket type" : "New ticket type"}
      footer={
        pending ? (
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={create.isPending}>Back</Button>
            <Button onClick={confirm} loading={create.isPending}>Create ticket type</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" form="ticket-type-form">Review</Button>
          </>
        )
      }
    >
      {pending ? (
        <div className="space-y-2 text-sm">
          <Alert type="warning">Ticket types cannot be edited or deleted after creation. Please check the details.</Alert>
          <p><span className="text-slate-500">Name:</span> <strong>{pending.name}</strong></p>
          <p><span className="text-slate-500">Price:</span> <strong>{formatCurrency(pending.price)}</strong></p>
          <p><span className="text-slate-500">Quantity:</span> <strong>{pending.totalQuantity}</strong></p>
        </div>
      ) : (
        <form id="ticket-type-form" onSubmit={handleSubmit((v) => setPending(v))} className="space-y-4" noValidate>
          {serverError && <Alert type="error">{serverError}</Alert>}
          <Alert type="info">Ticket types cannot be edited or deleted after creation.</Alert>
          <FormField label="Name" error={errors.name?.message} required><Input {...register("name")} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Price" error={errors.price?.message} required>
              <Input type="number" min={0} step="0.01" {...register("price")} />
            </FormField>
            <FormField label="Quantity" error={errors.totalQuantity?.message} helper={`Remaining capacity: ${remaining}`} required>
              <Input type="number" min={1} step={1} {...register("totalQuantity")} />
            </FormField>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function TicketTypesTab({ event }) {
  const { data, isLoading, error, refetch } = useTicketTypes(event._id);
  const [open, setOpen] = useState(false);
  const locked = event.status === "cancelled" || event.status === "completed";
  const remaining = event.capacity - event.allocatedTicketQuantity;

  const columns = [
    { key: "name", header: "Name", render: (t) => <span className="font-medium">{t.name}</span> },
    { key: "price", header: "Price", render: (t) => formatCurrency(t.price) },
    { key: "totalQuantity", header: "Total" },
    { key: "availableQuantity", header: "Available" },
    { key: "soldQuantity", header: "Sold" },
    {
      key: "pct",
      header: "Sold %",
      render: (t) => {
        const pct = t.totalQuantity ? Math.round((t.soldQuantity / t.totalQuantity) * 100) : 0;
        return (
          <div className="flex items-center gap-2">
            <div className="h-2 w-20 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
            <span className="text-xs tabular-nums text-slate-500">{pct}%</span>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Remaining capacity to allocate: <strong className="tabular-nums">{remaining}</strong> ({event.allocatedTicketQuantity}/{event.capacity} allocated)
        </p>
        {!locked && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New ticket type</Button>}
      </div>
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : data.ticketTypes.length === 0 ? (
        <EmptyState icon={Ticket} title="No ticket types yet" description="Attendees can only book once at least one ticket type exists." />
      ) : (
        <Table columns={columns} rows={data.ticketTypes} />
      )}
      <CreateTicketTypeModal open={open} onClose={() => setOpen(false)} eventId={event._id} remaining={remaining} />
    </div>
  );
}
