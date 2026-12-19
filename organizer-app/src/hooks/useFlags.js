import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../api/flags";

export const useMyFlags = () => useQuery({ queryKey: ["flags", "mine"], queryFn: api.getMyFlags });

export const useCreateFlag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createFlag,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["flags", "mine"] }),
  });
};
