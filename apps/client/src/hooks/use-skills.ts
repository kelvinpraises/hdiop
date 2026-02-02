import { useQuery } from "@tanstack/react-query";
import { usePrivy } from "@privy-io/react-auth";
import { newHttpBatchRpcSession } from "capnweb";
import type { AuthTarget } from "@/lib/rpc-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export function useSkills() {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["skills"],
    queryFn: async () => {
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.listAvailableSkills({ limit: 100 });
    },
    staleTime: 300000, // 5 minutes - skills don't change often
  });
}

export function useSkillDetails(skillId: string | null) {
  const { getAccessToken } = usePrivy();

  return useQuery({
    queryKey: ["skill", skillId],
    queryFn: async () => {
      if (!skillId) throw new Error("No skill ID");
      const token = await getAccessToken();
      if (!token) throw new Error("No access token");
      
      // Create a new batch and pipeline the calls
      const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
      const sessionPromise = batch.authenticate({ accessToken: token });
      return await sessionPromise.getSkillDetails({ skillId });
    },
    enabled: !!skillId,
    staleTime: 300000,
  });
}
