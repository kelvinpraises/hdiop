import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRpcSession } from "@/providers/rpc-session-provider";
import type { BountyActionStatus } from "@/lib/rpc-client";

export function useBounties(status?: BountyActionStatus) {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["bounties", status],
    queryFn: async () => {
      if (!session) throw new Error("No session");
      return await session.listBounties({ status, limit: 100 });
    },
    enabled: !!session,
    refetchInterval: 10000, // Refresh every 10 seconds
  });
}

export function useBountyDetails(bountyActionId: number | null) {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["bounty", bountyActionId],
    queryFn: async () => {
      if (!session || !bountyActionId) throw new Error("No session or bounty ID");
      return await session.getBountyDetails({ bountyActionId });
    },
    enabled: !!session && !!bountyActionId,
    refetchInterval: 5000, // Refresh every 5 seconds for real-time updates
  });
}

export function useAuditLogs(bountyActionId: number | null, includeInternal = false) {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["audit-logs", bountyActionId, includeInternal],
    queryFn: async () => {
      if (!session || !bountyActionId) throw new Error("No session or bounty ID");
      return await session.getAuditLogs({ bountyActionId, includeInternal });
    },
    enabled: !!session && !!bountyActionId,
    refetchInterval: 3000, // Refresh every 3 seconds for chat-like experience
  });
}

export function useInterruptBounty() {
  const { session } = useRpcSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bountyActionId,
      instruction,
    }: {
      bountyActionId: number;
      instruction: string;
    }) => {
      if (!session) throw new Error("No session");
      return await session.interruptBounty({ bountyActionId, instruction });
    },
    onSuccess: (_, variables) => {
      // Invalidate audit logs to show new user message
      queryClient.invalidateQueries({ queryKey: ["audit-logs", variables.bountyActionId] });
    },
  });
}

export function useAddUserFeedback() {
  const { session } = useRpcSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      bountyActionId,
      feedback,
    }: {
      bountyActionId: number;
      feedback: string;
    }) => {
      if (!session) throw new Error("No session");
      return await session.addUserFeedback({ bountyActionId, feedback });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["audit-logs", variables.bountyActionId] });
    },
  });
}

export function useCancelBounty() {
  const { session } = useRpcSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bountyActionId: number) => {
      if (!session) throw new Error("No session");
      return await session.cancelBounty({ bountyActionId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bounties"] });
    },
  });
}
