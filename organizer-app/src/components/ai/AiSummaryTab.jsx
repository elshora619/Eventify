import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { summarizeComments } from "../../api/ai";
import { useComments } from "../../hooks/useFeedback";
import { getErrorMessage, getStatus } from "../../api/errors";
import { formatDateTime } from "../../utils/format";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Alert from "../ui/Alert";

// The summary is not stored by the backend. It lives only in the query cache.
export default function AiSummaryTab({ event }) {
  const qc = useQueryClient();
  const key = ["aiSummary", event._id];
  const comments = useComments(event._id);
  const cached = useQuery({ queryKey: key, queryFn: () => null, enabled: false, staleTime: Infinity, gcTime: Infinity });

  const generate = useMutation({
    mutationFn: () => summarizeComments(event._id),
    onSuccess: (data) => qc.setQueryData(key, { ...data, generatedAt: new Date().toISOString() }),
  });

  const count = comments.data?.totalComments ?? 0;
  const result = cached.data;
  const error = generate.error;
  const status = getStatus(error);
  const alertType = status === 400 ? "info" : "error";

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="font-medium">Summarize attendee comments with AI</p>
          <p className="text-sm text-slate-500">
            {comments.isLoading ? "Loading comments…" : `${count} comment${count === 1 ? "" : "s"} available (latest 100 are analyzed).`}
          </p>
          {count === 0 && !comments.isLoading && <p className="mt-1 text-xs text-slate-500">No comments yet.</p>}
        </div>
        <Button onClick={() => generate.mutate()} loading={generate.isPending} disabled={count === 0 || comments.isLoading}>
          <Sparkles className="h-4 w-4" /> {result ? "Regenerate" : "Generate summary"}
        </Button>
      </Card>

      {generate.isPending && <Alert type="info">Generating summary… this can take up to 30 seconds.</Alert>}

      {error && !generate.isPending && (
        <Alert type={alertType}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{getErrorMessage(error)}</span>
            {status !== 400 && <Button size="sm" variant="secondary" onClick={() => generate.mutate()}>Retry</Button>}
          </div>
        </Alert>
      )}

      {result && (
        <Card className="p-5">
          <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
            <span>{result.commentsAnalyzed} comments analyzed</span>
            <span>Generated {formatDateTime(result.generatedAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{result.summary}</p>
        </Card>
      )}
    </div>
  );
}
