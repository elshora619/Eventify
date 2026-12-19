import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../api/tickets";

export const useAttendees = (eventId) =>
  useQuery({ queryKey: ["attendees", eventId], queryFn: () => api.getEventAttendees(eventId) });

export const useCheckIn = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.checkInTicket,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendees"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};
