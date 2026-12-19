import { Outlet } from "react-router-dom";
import { AuthProvider } from "../auth/AuthContext";

// Auth state lives inside the router so route guards and navigation can use it.
export default function RootLayout() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}
