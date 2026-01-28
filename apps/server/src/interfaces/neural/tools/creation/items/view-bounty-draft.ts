import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { bountyActionService } from "@/services/bounty/bounty-action-service";

export const viewBountyDraft = createTool({
  id: "viewBountyDraft",
  description: "View current state of bounty draft",
  inputSchema: z.object({
    bountyActionId: z.number(),
  }),
  execute: async (inputData, context) => {
    const bounty = await bountyActionService.getBountyAction(inputData.bountyActionId);
    return bounty;
  },
});
