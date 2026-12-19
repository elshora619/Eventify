import { Outlet } from "react-router-dom";
import { CalendarCheck } from "lucide-react";
import { APP_NAME } from "../config";

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-semibold">
          <CalendarCheck className="h-6 w-6 text-brand-500" /> {APP_NAME}
        </div>
        <div>
          <h2 className="text-3xl font-semibold leading-tight">Run your events, end to end.</h2>
          <p className="mt-3 max-w-md text-slate-300">
            Create events, define ticket types, check attendees in with QR codes and read
            attendee feedback — all in one place.
          </p>
        </div>
        <p className="text-sm text-slate-400">Eventify for organizers</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
