import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as eventsApi from "../api/events";
import * as ttApi from "../api/ticketTypes";
import * as bookingsApi from "../api/bookings";
import * as ticketsApi from "../api/tickets";
import * as reviewsApi from "../api/reviews";
import * as commentsApi from "../api/comments";
import * as flagsApi from "../api/flags";

export const usePublicEvents = (params) =>
  useQuery({
    queryKey: ["events", "public", params],
    queryFn: () => eventsApi.getPublishedEvents(params),
    placeholderData: (prev) => prev,
  });

export const usePublicEvent = (id) =>
  useQuery({ queryKey: ["events", "public", id], queryFn: () => eventsApi.getEvent(id), retry: false });

export const useAvailableTicketTypes = (eventId, options = {}) =>
  useQuery({
    queryKey: ["availableTicketTypes", eventId],
    queryFn: () => ttApi.getAvailableTicketTypes(eventId),
    retry: false,
    ...options,
  });

export const useMyBookings = () =>
  useQuery({ queryKey: ["bookings", "mine"], queryFn: bookingsApi.getMyBookings });

export const useBooking = (id) =>
  useQuery({ queryKey: ["bookings", id], queryFn: () => bookingsApi.getBooking(id), retry: false });

export const useMyTickets = () =>
  useQuery({ queryKey: ["tickets", "mine"], queryFn: ticketsApi.getMyTickets });

export const useReviews = (eventId) =>
  useQuery({ queryKey: ["reviews", eventId], queryFn: () => reviewsApi.getReviews(eventId) });

export const useComments = (eventId) =>
  useQuery({ queryKey: ["comments", eventId], queryFn: () => commentsApi.getComments(eventId) });

export const useMyFlags = () =>
  useQuery({ queryKey: ["flags", "mine"], queryFn: flagsApi.getMyFlags });

export const useCreateBooking = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bookingsApi.createBooking,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["availableTicketTypes", vars.eventId] });
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
};

export const useCancelBooking = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bookingsApi.cancelBooking,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["tickets"] });
      qc.invalidateQueries({ queryKey: ["availableTicketTypes"] });
    },
  });
};

export const useCreateReview = (eventId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rating) => reviewsApi.createReview(eventId, rating),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reviews", eventId] }),
  });
};

export const useCreateComment = (eventId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content) => commentsApi.createComment(eventId, content),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comments", eventId] }),
  });
};

export const useCreateFlag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: flagsApi.createFlag,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["flags", "mine"] }),
  });
};
