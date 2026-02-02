import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivy } from "@privy-io/react-auth";
import { useNavigate } from "@tanstack/react-router";
import { newHttpBatchRpcSession } from "capnweb";
import type { AuthTarget } from "@/lib/rpc-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export function useRequestBounty() {
  const { getAccessToken } = usePrivy();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (prompt: string) => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.requestBountyCreation({ prompt });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["bounties"] });
      // Navigate to the bounty chat
      console.log("Bounty created with ID:", data.bountyActionId);
      navigate({ to: `/bounty/${data.bountyActionId}` });
    },
  });
}
