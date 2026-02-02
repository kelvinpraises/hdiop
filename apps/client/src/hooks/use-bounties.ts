import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivy } from "@privy-io/react-auth";
import { newHttpBatchRpcSession } from "capnweb";
import type { AuthTarget, BountyActionStatus } from "@/lib/rpc-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export function useBounties(status?: BountyActionStatus) {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["bounties", status],
    queryFn: async () => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.listBounties({ status, limit: 100 });
    },
    staleTime: 30000, // Consider data fresh for 30 seconds
  });
}

export function useBountyDetails(bountyActionId: number | null) {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["bounty", bountyActionId],
    queryFn: async () => {
      if (!bountyActionId) throw new Error("No bounty ID");
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      console.log("Fetching bounty details for ID:", bountyActionId);
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      const result = await sessionPromise.getBountyDetails({ bountyActionId });
      
      console.log("Bounty details received:", result);
      return result;
    },
    enabled: !!bountyActionId,
    retry: 3,
    staleTime: Infinity, // Don't refetch unless explicitly invalidated
  });
}

export function useAuditLogs(bountyActionId: number | null, includeInternal = false) {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["audit-logs", bountyActionId, includeInternal],
    queryFn: async () => {
      console.log("[useAuditLogs] Starting query for bounty:", bountyActionId);
      
      if (!bountyActionId) throw new Error("No bounty ID");
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      console.log("[useAuditLogs] Got token, making RPC call...");
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      const result = await sessionPromise.getAuditLogs({ bountyActionId, includeInternal });
      
      console.log("[useAuditLogs] RPC call successful, received logs:", result);
      console.log("[useAuditLogs] Logs count:", result?.length);
      
      return result;
    },
    enabled: !!bountyActionId,
    staleTime: Infinity, // SSE provides real-time updates, no need to poll
    retry: 1,
  });
}

export function useInterruptBounty() {
  const { getAccessToken } = usePrivy();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bountyActionId,
      instruction,
    }: {
      bountyActionId: number;
      instruction: string;
    }) => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.interruptBounty({ bountyActionId, instruction });
    },
    onSuccess: (_, variables) => {
      // Invalidate audit logs to show new user message
      queryClient.invalidateQueries({ queryKey: ["audit-logs", variables.bountyActionId] });
    },
  });
}

export function useAddUserFeedback() {
  const { getAccessToken } = usePrivy();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bountyActionId,
      feedback,
    }: {
      bountyActionId: number;
      feedback: string;
    }) => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.addUserFeedback({ bountyActionId, feedback });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["audit-logs", variables.bountyActionId] });
    },
  });
}

export function useCancelBounty() {
  const { getAccessToken } = usePrivy();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bountyActionId: number) => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.cancelBounty({ bountyActionId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bounties"] });
    },
  });
}
