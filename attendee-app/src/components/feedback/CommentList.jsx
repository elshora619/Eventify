import Card from "../ui/Card";
import Skeleton from "../ui/Skeleton";
import { useComments } from "../../hooks/queries";
import { getErrorMessage } from "../../api/errors";
import { formatDateTime } from "../../utils/format";

export default function CommentList({ eventId }) {
  const { data, isLoading, error } = useComments(eventId);
  if (isLoading) return <Skeleton className="h-20 w-full" />;
  if (error) return <p className="text-sm text-rose-600">{getErrorMessage(error)}</p>;

  const comments = [...data.comments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-lg font-semibold">Comments ({data.totalComments})</h2>
      {comments.length === 0 ? (
        <p className="text-sm text-slate-500">No comments yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {comments.map((c) => (
            <li key={c._id} className="py-3">
              <p className="text-sm font-medium text-slate-800">
                {c.attendee?.name || "Attendee"}{" "}
                <span className="font-normal text-slate-400">· {formatDateTime(c.createdAt)}</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{c.content}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
