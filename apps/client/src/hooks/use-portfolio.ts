import { useQuery } from "@tanstack/react-query";
import { useRpcSession } from "@/providers/rpc-session-provider";

export function usePortfolio() {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["portfolio"],
    queryFn: async () => {
      if (!session) throw new Error("No session");
      return await session.getPortfolio();
    },
    enabled: !!session,
    staleTime: 30000, // 30 seconds
  });
}

export function useWalletBalances() {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["wallet-balances"],
    queryFn: async () => {
      if (!session) throw new Error("No session");
      return await session.getWalletBalances();
    },
    enabled: !!session,
    refetchInterval: 60000, // Refresh every minute
  });
}
