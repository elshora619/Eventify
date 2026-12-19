import Card from "../ui/Card";
import { formatDateTime } from "../../utils/format";

const Row = ({ label, children }) => (
  <div className="grid gap-1 py-2 sm:grid-cols-3">
    <dt className="text-sm text-slate-500">{label}</dt>
    <dd className="text-sm text-slate-900 sm:col-span-2">{children}</dd>
  </div>
);

export default function EventOverview({ event }) {
  return (
    <Card className="p-5">
      {event.image && (
        <img src={event.image} alt="" className="mb-4 h-52 w-full rounded-lg object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
      )}
      <dl className="divide-y divide-slate-100">
        <Row label="Category">{event.category}</Row>
        <Row label="Date">{formatDateTime(event.date)}</Row>
        <Row label="Venue">{event.venue?.name} — {event.venue?.address}</Row>
        <Row label="Capacity">{event.capacity}</Row>
        <Row label="Allocated to ticket types">{event.allocatedTicketQuantity}</Row>
        <Row label="Description"><p className="whitespace-pre-wrap">{event.description}</p></Row>
        <Row label="Created">{formatDateTime(event.createdAt)}</Row>
      </dl>
    </Card>
  );
}
