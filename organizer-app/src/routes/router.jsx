import { createBrowserRouter, Navigate } from "react-router-dom";
import RootLayout from "../layouts/RootLayout";
import AuthLayout from "../layouts/AuthLayout";
import DashboardLayout from "../layouts/DashboardLayout";
import ProtectedRoute from "../auth/ProtectedRoute";
import GuestRoute from "../auth/GuestRoute";
import Login from "../pages/Login";
import Register from "../pages/Register";
import NotFound from "../pages/NotFound";
import Dashboard from "../pages/Dashboard";
import Events from "../pages/Events";
import EventCreate from "../pages/EventCreate";
import EventDetails from "../pages/EventDetails";
import EventEdit from "../pages/EventEdit";
import CheckIn from "../pages/CheckIn";
import Flags from "../pages/Flags";

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <GuestRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: "/login", element: <Login /> },
              { path: "/register", element: <Register /> },
            ],
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <DashboardLayout />,
            children: [
              { path: "/dashboard", element: <Dashboard /> },
              { path: "/events", element: <Events /> },
              { path: "/events/new", element: <EventCreate /> },
              { path: "/events/:eventId", element: <EventDetails /> },
              { path: "/events/:eventId/edit", element: <EventEdit /> },
              { path: "/check-in", element: <CheckIn /> },
              { path: "/flags", element: <Flags /> },
            ],
          },
        ],
      },
      { path: "/", element: <Navigate to="/dashboard" replace /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export default router;
