import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCreateBooking } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import { formatCurrency } from "../utils/format";

export default function Checkout() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const mutation = useCreateBooking();

  if (!state?.eventId || !state?.items?.length) return <Navigate to="/" replace />;
  const { eventId, eventTitle, items } = state;
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

  const confirm = () => {
    setError("");
    const payload = {
      eventId,
      items: items.map((i) => ({ ticketType: i.ticketType, quantity: Number(i.quantity) })),
    };
    mutation.mutate(payload, {
      onSuccess: (data) => {
        toast.success("Booking confirmed");
        navigate(`/bookings/${data.booking._id}?new=1`, { replace: true });
      },
      onError: (err) => {
        setError(getErrorMessage(err));
        qc.invalidateQueries({ queryKey: ["availableTicketTypes", eventId] });
      },
    });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Checkout" description={eventTitle} />
      <Card className="space-y-4 p-5">
        <Alert type="info">
          <span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Simulated checkout — no real payment is taken.</span>
        </Alert>
        {error && (
          <Alert type="error">
            {error}{" "}
            <Link to={`/events/${eventId}`} className="font-medium underline">Back to event</Link>
          </Alert>
        )}
        <ul className="divide-y divide-slate-100">
          {items.map((i) => (
            <li key={i.ticketType} className="flex items-center justify-between py-3 text-sm">
              <span>{i.name} × {i.quantity}</span>
              <span className="tabular-nums">{formatCurrency(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="font-medium">Estimated total</span>
          <span className="text-xl font-semibold tabular-nums">{formatCurrency(total)}</span>
        </div>
        <div className="flex gap-2">
          <Link to={`/events/${eventId}`}><Button variant="secondary">Back</Button></Link>
          <Button className="flex-1" onClick={confirm} loading={mutation.isPending}>Confirm booking</Button>
        </div>
      </Card>
    </div>
  );
}
