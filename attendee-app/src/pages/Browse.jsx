import { useState } from "react";
import { Search } from "lucide-react";
import { usePublicEvents } from "../hooks/queries";
import { getErrorMessage } from "../api/errors";
import EventCard from "../components/events/EventCard";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";

const LIMIT = 12;
const EMPTY = { q: "", category: "", from: "", to: "" };

export default function Browse() {
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch, isFetching } = usePublicEvents({ ...filters, page, limit: LIMIT });

  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const apply = (e) => {
    e.preventDefault();
    setFilters(draft);
    setPage(1);
  };
  const reset = () => {
    setDraft(EMPTY);
    setFilters(EMPTY);
    setPage(1);
  };
  const pagination = data?.pagination;

  return (
    <div>
      <section className="mb-6 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-10 text-white">
        <h1 className="text-3xl font-bold">Find your next event</h1>
        <p className="mt-2 text-brand-100">Browse upcoming events and book tickets in a few clicks.</p>
      </section>

      <form onSubmit={apply} className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <FormField label="Search" className="lg:col-span-2">
          <Input placeholder="Title or description" value={draft.q} onChange={set("q")} />
        </FormField>
        <FormField label="Category"><Input placeholder="e.g. Music" value={draft.category} onChange={set("category")} /></FormField>
        <FormField label="From"><Input type="date" value={draft.from} onChange={set("from")} /></FormField>
        <FormField label="To"><Input type="date" value={draft.to} onChange={set("to")} /></FormField>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit"><Search className="h-4 w-4" /> Search</Button>
          <Button variant="secondary" onClick={reset}>Reset</Button>
        </div>
      </form>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72 w-full rounded-xl" />)}
        </div>
      ) : error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : data.events.length === 0 ? (
        <EmptyState title="No events found" description="Try different filters or check back later." />
      ) : (
        <>
          <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${isFetching ? "opacity-70" : ""}`}>
            {data.events.map((ev) => <EventCard key={ev._id} event={ev} />)}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="secondary" size="sm" disabled={!pagination.hasPreviousPage} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="text-sm text-slate-600">Page {pagination.currentPage} of {pagination.totalPages}</span>
              <Button variant="secondary" size="sm" disabled={!pagination.hasNextPage} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
