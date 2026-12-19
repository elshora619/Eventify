import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MessageSquare } from "lucide-react";
import { useComments, useReviews } from "../../hooks/useFeedback";
import { formatDateTime } from "../../utils/format";
import { getErrorMessage } from "../../api/errors";
import Card from "../ui/Card";
import StarRating from "../ui/StarRating";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";
import ErrorState from "../ui/ErrorState";

export default function FeedbackTab({ event }) {
  const reviews = useReviews(event._id);
  const comments = useComments(event._id);

  if (reviews.isLoading || comments.isLoading) return <Skeleton className="h-40 w-full" />;
  if (reviews.error) return <ErrorState message={getErrorMessage(reviews.error)} onRetry={reviews.refetch} />;
  if (comments.error) return <ErrorState message={getErrorMessage(comments.error)} onRetry={comments.refetch} />;

  const { averageRating, totalReviews, reviews: list } = reviews.data;
  const distribution = [5, 4, 3, 2, 1].map((n) => ({
    stars: `${n}★`,
    count: list.filter((r) => r.rating === n).length,
  }));
  const commentList = [...comments.data.comments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Average rating</p>
          <div className="mt-1 flex items-center gap-3">
            <span className="text-3xl font-semibold tabular-nums">{totalReviews ? averageRating.toFixed(2) : "—"}</span>
            <StarRating value={averageRating} />
          </div>
          <p className="mt-1 text-sm text-slate-500">{totalReviews} rating{totalReviews === 1 ? "" : "s"}</p>
        </Card>
        <Card className="p-5">
          <p className="mb-2 text-sm text-slate-500">Rating distribution</p>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution} layout="vertical" margin={{ left: 0, right: 12 }}>
                <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="stars" width={32} />
                <Tooltip />
                <Bar dataKey="count" fill="#f59e0b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <section>
        <h3 className="mb-2 font-semibold">Ratings</h3>
        {list.length === 0 ? (
          <p className="text-sm text-slate-500">No ratings yet.</p>
        ) : (
          <Card className="divide-y divide-slate-100">
            {list.map((r) => (
              <div key={r._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium">{r.attendee?.name}</span>
                <span className="flex items-center gap-3">
                  <StarRating value={r.rating} size="h-4 w-4" />
                  <span className="text-xs text-slate-500">{formatDateTime(r.createdAt)}</span>
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Comments ({comments.data.totalComments})</h3>
        {commentList.length === 0 ? (
          <EmptyState icon={MessageSquare} title="No comments yet" />
        ) : (
          <div className="space-y-3">
            {commentList.map((c) => (
              <Card key={c._id} className="p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{c.attendee?.name}</span>
                  <span className="text-xs text-slate-500">{formatDateTime(c.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{c.content}</p>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
