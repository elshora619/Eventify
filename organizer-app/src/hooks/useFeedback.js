import { useQuery } from "@tanstack/react-query";
import * as api from "../api/feedback";

export const useReviews = (eventId) =>
  useQuery({ queryKey: ["reviews", eventId], queryFn: () => api.getReviews(eventId) });

export const useComments = (eventId) =>
  useQuery({ queryKey: ["comments", eventId], queryFn: () => api.getComments(eventId) });
