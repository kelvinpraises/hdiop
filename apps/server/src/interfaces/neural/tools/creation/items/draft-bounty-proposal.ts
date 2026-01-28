import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { bountyActionService } from "@/services/bounty/bounty-action-service";

export const draftBountyProposal = createTool({
  id: "draftBountyProposal",
  description: "Create or update bounty draft (iterative)",
  inputSchema: z.object({
    bountyActionId: z.number(),
    title: z.string().optional(),
    description: z.string().optional(),
    requirements: z.string().optional(),
    reward: z.number().optional(),
    rewardAsset: z.string().optional(), // CAIP-19 format
    deadline: z.string().optional(), // ISO date
  }),
  execute: async (inputData, context) => {
    const { bountyActionId, rewardAsset, deadline, ...updates } = inputData;

    const updateData: any = { ...updates };

    if (rewardAsset) {
      updateData.reward_asset = rewardAsset;
    }

    if (deadline) {
      updateData.deadline = new Date(deadline);
    }

    await bountyActionService.updateBountyAction(bountyActionId, updateData);

    return { success: true, bountyActionId };
  },
});
