import { Link, Outlet } from "react-router-dom";
import { CalendarCheck } from "lucide-react";
import { APP_NAME } from "../config";

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <Link to="/" className="mb-6 flex items-center gap-2 text-xl font-semibold text-brand-700">
        <CalendarCheck className="h-6 w-6" /> {APP_NAME}
      </Link>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Outlet />
      </div>
    </div>
  );
}
