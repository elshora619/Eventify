import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { CalendarCheck, LogOut, Menu, X } from "lucide-react";
import { APP_NAME } from "../config";
import { useAuth } from "../auth/useAuth";
import Button from "../components/ui/Button";

const links = [
  { to: "/", label: "Events", end: true },
  { to: "/tickets", label: "My Tickets" },
  { to: "/bookings", label: "My Bookings" },
  { to: "/flags", label: "My Flags" },
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();
  const authed = status === "authenticated";
  const visible = authed ? links : links.slice(0, 1);

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate("/", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-brand-700">
            <CalendarCheck className="h-6 w-6" /> {APP_NAME}
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {visible.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {authed ? (
              <>
                <span className="text-sm text-slate-600">{user?.name}</span>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" /> Logout
                </Button>
              </>
            ) : status === "guest" ? (
              <>
                <Link to="/login" className="px-3 py-2 text-sm font-medium text-slate-700 hover:underline">Login</Link>
                <Link to="/register" className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">Register</Link>
              </>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Toggle menu"
            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden">
            {visible.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass} onClick={() => setOpen(false)}>
                {l.label}
              </NavLink>
            ))}
            {authed ? (
              <button type="button" onClick={handleLogout} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50">
                Logout{user?.name ? ` (${user.name})` : ""}
              </button>
            ) : status === "guest" ? (
              <>
                <NavLink to="/login" className={linkClass} onClick={() => setOpen(false)}>Login</NavLink>
                <NavLink to="/register" className={linkClass} onClick={() => setOpen(false)}>Register</NavLink>
              </>
            ) : null}
          </div>
        )}
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
