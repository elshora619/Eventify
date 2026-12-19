import { createBrowserRouter } from "react-router-dom";
import RootLayout from "../layouts/RootLayout";
import AuthLayout from "../layouts/AuthLayout";
import PublicLayout from "../layouts/PublicLayout";
import ProtectedRoute from "../auth/ProtectedRoute";
import GuestRoute from "../auth/GuestRoute";
import Login from "../pages/Login";
import Register from "../pages/Register";
import NotFound from "../pages/NotFound";
import Browse from "../pages/Browse";
import EventDetails from "../pages/EventDetails";
import Checkout from "../pages/Checkout";
import MyBookings from "../pages/MyBookings";
import BookingDetails from "../pages/BookingDetails";
import MyTickets from "../pages/MyTickets";
import AttendedEvent from "../pages/AttendedEvent";
import MyFlags from "../pages/MyFlags";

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
        element: <PublicLayout />,
        children: [
          { path: "/", element: <Browse /> },
          { path: "/events/:eventId", element: <EventDetails /> },
          {
            element: <ProtectedRoute />,
            children: [
              { path: "/checkout", element: <Checkout /> },
              { path: "/bookings", element: <MyBookings /> },
              { path: "/bookings/:bookingId", element: <BookingDetails /> },
              { path: "/tickets", element: <MyTickets /> },
              { path: "/my-events/:eventId", element: <AttendedEvent /> },
              { path: "/flags", element: <MyFlags /> },
            ],
          },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default router;
