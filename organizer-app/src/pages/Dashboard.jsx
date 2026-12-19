import { Link } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { CalendarDays, CalendarPlus, CheckCheck, DollarSign, Ticket, TicketCheck } from "lucide-react";
import { useDashboard } from "../hooks/useDashboard";
import { formatCurrency, formatDateTime } from "../utils/format";
import { getErrorMessage } from "../api/errors";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import StatusBadge from "../components/ui/StatusBadge";
import StatCard from "../components/dashboard/StatCard";

const STATUS_COLORS = { Upcoming: "#4f46e5", Draft: "#94a3b8", Cancelled: "#e11d48", Past: "#475569" };
const shorten = (s) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useDashboard();

  if (isLoading) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      </>
    );
  }
  if (error) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      </>
    );
  }

  const { overview: o, events } = data;
  if (o.totalEvents === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState
          icon={CalendarDays}
          title="No events yet"
          description="Create your first event to see statistics here."
          action={<Link to="/events/new"><Button><CalendarPlus className="h-4 w-4" /> Create your first event</Button></Link>}
        />
      </>
    );
  }

  const statusData = [
    { name: "Upcoming", value: o.upcomingEvents },
    { name: "Draft", value: o.draftEvents },
    { name: "Cancelled", value: o.cancelledEvents },
    { name: "Past", value: o.completedOrPastEvents },
  ].filter((d) => d.value > 0);

  const chartEvents = events
    .filter((e) => e.status !== "cancelled" && e.status !== "draft")
    .map((e) => ({ ...e, label: shorten(e.title) }));
  const salesData = chartEvents.map((e) => ({
    label: e.label, Sold: e.ticketsSold, Available: e.ticketsAvailable,
  }));
  const checkinData = chartEvents.map((e) => ({ label: e.label, "Check-in rate %": e.checkInRate }));
  const upcoming = events
    .filter((e) => e.status === "published" && new Date(e.date) >= new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  return (
    <>
      <PageHeader title="Dashboard" description="Statistics for your events (cancelled events are excluded from ticket and revenue totals)." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total events" value={o.totalEvents} hint={`${o.upcomingEvents} upcoming · ${o.draftEvents} draft`} icon={CalendarDays} />
        <StatCard label="Tickets sold" value={o.totalTicketsSold} hint={`${o.totalTicketsAvailable} still available`} icon={Ticket} />
        <StatCard label="Revenue (simulated)" value={formatCurrency(o.totalRevenue)} hint={`${o.totalConfirmedBookings} confirmed bookings`} icon={DollarSign} />
        <StatCard label="Check-in rate" value={`${o.checkInRate}%`} hint={`${o.checkedInTickets} tickets checked in`} icon={CheckCheck} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-2 font-semibold">Events by status</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {statusData.map((d) => <Cell key={d.name} fill={STATUS_COLORS[d.name]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><TicketCheck className="h-4 w-4" /> Upcoming events</h2>
          {upcoming.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming published events.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((e) => (
                <li key={e._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link to={`/events/${e._id}`} className="block truncate font-medium text-brand-700 hover:underline">{e.title}</Link>
                    <p className="text-xs text-slate-500">{formatDateTime(e.date)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    <span className="tabular-nums text-slate-600">{e.ticketsSold}/{e.ticketsSold + e.ticketsAvailable}</span>
                    <StatusBadge kind="event" value={e.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 font-semibold">Tickets sold vs available</h2>
          {salesData.length === 0 ? (
            <p className="text-sm text-slate-500">No published events yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesData}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Sold" stackId="a" fill="#4f46e5" />
                  <Bar dataKey="Available" stackId="a" fill="#c7d2fe" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-2 font-semibold">Check-in progress</h2>
          {checkinData.length === 0 ? (
            <p className="text-sm text-slate-500">No published events yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={checkinData}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" />
                  <Tooltip />
                  <Bar dataKey="Check-in rate %" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
