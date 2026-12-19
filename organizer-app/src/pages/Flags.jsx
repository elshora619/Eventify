import { Flag } from "lucide-react";
import { useMyFlags } from "../hooks/useFlags";
import { FLAG_REASONS } from "../utils/status";
import { formatDate } from "../utils/format";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Table from "../components/ui/Table";
import StatusBadge from "../components/ui/StatusBadge";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";

export default function Flags() {
  const { data, isLoading, error, refetch } = useMyFlags();

  const columns = [
    { key: "event", header: "Event", render: (f) => f.event?.title || "—" },
    { key: "user", header: "Reported attendee", render: (f) => f.reportedUser?.name || "—" },
    { key: "reason", header: "Reason", render: (f) => FLAG_REASONS[f.reason] || f.reason },
    { key: "description", header: "Description", render: (f) => f.description || "—" },
    { key: "status", header: "Status", render: (f) => <StatusBadge kind="flag" value={f.status} /> },
    { key: "createdAt", header: "Date", render: (f) => formatDate(f.createdAt) },
  ];

  return (
    <>
      <PageHeader title="My flags" description="No-show flags you have submitted." />
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : data.flags.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No flags submitted"
          description="After an event has passed you can flag no-show attendees from the event's Attendees tab."
        />
      ) : (
        <Table columns={columns} rows={data.flags} />
      )}
    </>
  );
}
