import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivy } from "@privy-io/react-auth";
import { newHttpBatchRpcSession } from "capnweb";
import type { AuthTarget, PortfolioPolicy } from "@/lib/rpc-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export function useUpdatePolicy() {
  const { getAccessToken } = usePrivy();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (policy: PortfolioPolicy) => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.updatePolicy({ policy });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    },
  });
}
