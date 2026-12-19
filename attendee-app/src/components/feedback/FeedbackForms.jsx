import { useState } from "react";
import { toast } from "sonner";
import Card from "../ui/Card";
import Button from "../ui/Button";
import Textarea from "../ui/Textarea";
import Alert from "../ui/Alert";
import StarRating from "../ui/StarRating";
import { useCreateComment, useCreateReview } from "../../hooks/queries";
import { getErrorMessage } from "../../api/errors";

export function RatingForm({ eventId }) {
  const [rating, setRating] = useState(0);
  const [error, setError] = useState("");
  const mutation = useCreateReview(eventId);

  const submit = () => {
    setError("");
    mutation.mutate(rating, {
      onSuccess: () => toast.success("Thanks for rating!"),
      onError: (err) => setError(getErrorMessage(err)),
    });
  };

  return (
    <Card className="space-y-3 p-4">
      <h2 className="text-lg font-semibold">Rate this event</h2>
      {error && <Alert type="error">{error}</Alert>}
      <StarRating value={rating} onChange={setRating} size="h-8 w-8" />
      <Button onClick={submit} disabled={rating < 1} loading={mutation.isPending}>
        Submit rating
      </Button>
    </Card>
  );
}

export function CommentForm({ eventId }) {
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const mutation = useCreateComment(eventId);
  const trimmed = content.trim();

  const submit = (e) => {
    e.preventDefault();
    setError("");
    mutation.mutate(trimmed, {
      onSuccess: () => {
        setContent("");
        toast.success("Comment posted");
      },
      onError: (err) => setError(getErrorMessage(err)),
    });
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="text-lg font-semibold">Leave a comment</h2>
        {error && <Alert type="error">{error}</Alert>}
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={1000} placeholder="Share your experience…" />
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500 tabular-nums">{content.length}/1000</span>
          <Button type="submit" disabled={trimmed.length < 1} loading={mutation.isPending}>
            Post comment
          </Button>
        </div>
      </form>
    </Card>
  );
}
