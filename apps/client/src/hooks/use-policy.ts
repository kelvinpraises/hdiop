import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRpcSession } from "@/providers/rpc-session-provider";
import type { PortfolioPolicy } from "@/lib/rpc-client";

export function useUpdatePolicy() {
  const { session } = useRpcSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (policy: PortfolioPolicy) => {
      if (!session) throw new Error("No session");
      return await session.updatePolicy({ policy });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    },
  });
}
