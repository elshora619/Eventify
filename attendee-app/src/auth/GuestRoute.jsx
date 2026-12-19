import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";
import FullPageLoader from "../components/ui/FullPageLoader";

export default function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageLoader />;
  if (status === "authenticated") {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search || ""}` : "/";
    return <Navigate to={target} replace state={from?.state} />;
  }
  return <Outlet />;
}
