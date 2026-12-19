import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-5xl font-bold text-brand-600">404</p>
      <p className="mt-2 text-lg font-medium text-slate-800">Page not found</p>
      <Link to="/" className="mt-4 text-sm font-medium text-brand-600 hover:underline">
        Go back home
      </Link>
    </div>
  );
}
