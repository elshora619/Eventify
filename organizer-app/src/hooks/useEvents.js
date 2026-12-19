import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as eventsApi from "../api/events";

export const useMyEvents = () =>
  useQuery({ queryKey: ["events", "mine"], queryFn: eventsApi.getMyEvents });

// No "event by id" endpoint for organizers: select from the my-events list (F2)
export const useMyEvent = (id) =>
  useQuery({
    queryKey: ["events", "mine"],
    queryFn: eventsApi.getMyEvents,
    select: (data) => data.events.find((e) => e._id === id) || null,
  });

const useInvalidateEvents = () => {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["events", "mine"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
};

export const useCreateEvent = () => {
  const invalidate = useInvalidateEvents();
  return useMutation({ mutationFn: eventsApi.createEvent, onSuccess: invalidate });
};

export const useUpdateEvent = (id) => {
  const invalidate = useInvalidateEvents();
  return useMutation({ mutationFn: (payload) => eventsApi.updateEvent(id, payload), onSuccess: invalidate });
};

export const useCancelEvent = (id) => {
  const qc = useQueryClient();
  const invalidate = useInvalidateEvents();
  return useMutation({
    mutationFn: () => eventsApi.cancelEvent(id),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ["ticketTypes", id] });
      qc.invalidateQueries({ queryKey: ["attendees", id] });
    },
  });
};
