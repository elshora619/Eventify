import StarRating from "../ui/StarRating";
import Card from "../ui/Card";
import Skeleton from "../ui/Skeleton";
import { useReviews } from "../../hooks/queries";
import { getErrorMessage } from "../../api/errors";

export default function RatingSummary({ eventId }) {
  const { data, isLoading, error } = useReviews(eventId);
  if (isLoading) return <Skeleton className="h-20 w-full" />;
  if (error) return <p className="text-sm text-rose-600">{getErrorMessage(error)}</p>;

  const counts = [5, 4, 3, 2, 1].map((n) => data.reviews.filter((r) => r.rating === n).length);
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-lg font-semibold">Ratings</h2>
      {data.totalReviews === 0 ? (
        <p className="text-sm text-slate-500">No ratings yet.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-3xl font-semibold tabular-nums">{data.averageRating.toFixed(1)}</p>
            <StarRating value={data.averageRating} />
            <p className="mt-1 text-xs text-slate-500">{data.totalReviews} rating{data.totalReviews > 1 ? "s" : ""}</p>
          </div>
          <div className="min-w-48 flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((n, i) => (
              <div key={n} className="flex items-center gap-2 text-xs">
                <span className="w-3">{n}</span>
                <div className="h-2 flex-1 rounded bg-slate-100">
                  <div className="h-2 rounded bg-amber-400" style={{ width: `${(counts[i] / data.totalReviews) * 100}%` }} />
                </div>
                <span className="w-5 text-right tabular-nums text-slate-500">{counts[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
