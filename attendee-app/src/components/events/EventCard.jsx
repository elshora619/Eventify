import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import EventImage from "./EventImage";
import Badge from "../ui/Badge";
import { formatDateTime } from "../../utils/format";

export default function EventCard({ event }) {
  return (
    <Link
      to={`/events/${event._id}`}
      className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
    >
      <EventImage event={event} />
      <div className="space-y-2 p-4">
        <Badge color="indigo">{event.category}</Badge>
        <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-brand-700">{event.title}</h3>
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          <CalendarDays className="h-4 w-4 shrink-0" /> {formatDateTime(event.date)}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          <MapPin className="h-4 w-4 shrink-0" /> <span className="truncate">{event.venue?.name}</span>
        </p>
        <p className="pt-1 text-sm font-medium text-brand-600">View tickets →</p>
      </div>
    </Link>
  );
}
