import { useQuery } from "@tanstack/react-query";
import { usePrivy } from "@privy-io/react-auth";
import { newHttpBatchRpcSession } from "capnweb";
import type { AuthTarget } from "@/lib/rpc-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export function usePortfolio() {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["portfolio"],
    queryFn: async () => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      // Pipeline: call getPortfolio on the promise without awaiting first
      return await sessionPromise.getPortfolio();
    },
    staleTime: 30000, // 30 seconds
  });
}

export function useWalletBalances() {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["wallet-balances"],
    queryFn: async () => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      // Pipeline: call getWalletBalances on the promise without awaiting first
      return await sessionPromise.getWalletBalances();
    },
    refetchInterval: 60000, // Refresh every minute
  });
}
