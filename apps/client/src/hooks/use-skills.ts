import { useQuery } from "@tanstack/react-query";
import { useRpcSession } from "@/providers/rpc-session-provider";

export function useSkills() {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["skills"],
    queryFn: async () => {
      if (!session) throw new Error("No session");
      return await session.listAvailableSkills({ limit: 100 });
    },
    enabled: !!session,
    staleTime: 300000, // 5 minutes - skills don't change often
  });
}

export function useSkillDetails(skillId: string | null) {
  const { session } = useRpcSession();

  return useQuery({
    queryKey: ["skill", skillId],
    queryFn: async () => {
      if (!session || !skillId) throw new Error("No session or skill ID");
      return await session.getSkillDetails({ skillId });
    },
    enabled: !!session && !!skillId,
    staleTime: 300000,
  });
}
