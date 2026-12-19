import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../api/ticketTypes";

export const useTicketTypes = (eventId) =>
  useQuery({ queryKey: ["ticketTypes", eventId], queryFn: () => api.getTicketTypes(eventId) });

export const useCreateTicketType = (eventId) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.createTicketType(eventId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ticketTypes", eventId] });
      qc.invalidateQueries({ queryKey: ["events", "mine"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};
