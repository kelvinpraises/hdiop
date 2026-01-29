import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRpcSession } from "@/providers/rpc-session-provider";
import { useNavigate } from "@tanstack/react-router";

export function useRequestBounty() {
  const { session } = useRpcSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (prompt: string) => {
      if (!session) throw new Error("No session");
      return await session.requestBountyCreation({ prompt });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["bounties"] });
      // Navigate to the bounty chat
      navigate({ to: `/bounty/${data.bountyActionId}` });
    },
  });
}
