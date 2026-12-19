import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";
import { useMyBookings } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Card from "../components/ui/Card";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import StatusBadge from "../components/ui/StatusBadge";
import { formatCurrency, formatDateTime } from "../utils/format";

export default function MyBookings() {
  const { data, isLoading, error, refetch } = useMyBookings();
  return (
    <>
      <PageHeader title="My Bookings" />
      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : data.bookings.length === 0 ? (
        <EmptyState icon={Ticket} title="No bookings yet" description="Browse events to book your first ticket." action={<Link to="/" className="font-medium text-brand-600 hover:underline">Browse events</Link>} />
      ) : (
        <div className="space-y-3">
          {data.bookings.map((b) => (
            <Link key={b._id} to={`/bookings/${b._id}`} className="block">
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:shadow-md">
                <div>
                  <p className="font-medium text-slate-900">{b.event?.title || "Event no longer available"}</p>
                  <p className="text-sm text-slate-500">{b.event ? formatDateTime(b.event.date) : "—"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge kind="booking" value={b.status} />
                  <StatusBadge kind="checkout" value={b.checkoutStatus} />
                  <span className="font-semibold tabular-nums">{formatCurrency(b.totalAmount)}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
