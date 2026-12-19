import { Flag } from "lucide-react";
import { useMyFlags } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Table from "../components/ui/Table";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import StatusBadge from "../components/ui/StatusBadge";
import { FLAG_REASONS } from "../utils/status";
import { formatDate } from "../utils/format";

export default function MyFlags() {
  const { data, isLoading, error, refetch } = useMyFlags();
  const columns = [
    { key: "event", header: "Event", render: (f) => f.event?.title || "—" },
    { key: "reportedUser", header: "Reported", render: (f) => f.reportedUser?.name || "—" },
    { key: "reason", header: "Reason", render: (f) => FLAG_REASONS[f.reason] || f.reason },
    { key: "description", header: "Description", render: (f) => f.description || "—" },
    { key: "status", header: "Status", render: (f) => <StatusBadge kind="flag" value={f.status} /> },
    { key: "createdAt", header: "Date", render: (f) => formatDate(f.createdAt) },
  ];
  return (
    <>
      <PageHeader title="My Flags" description="Reports you have submitted. Status is read-only." />
      {isLoading ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : data.flags.length === 0 ? (
        <EmptyState icon={Flag} title="No flags submitted" />
      ) : (
        <Table columns={columns} rows={data.flags} />
      )}
    </>
  );
}
