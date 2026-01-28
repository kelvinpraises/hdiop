import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { poidhIntegrationService } from "@/services/system/poidh-integration-service";

export const getSubmissions = createTool({
  id: "getSubmissions",
  description: "Fetch all submissions for a bounty from poidh",
  inputSchema: z.object({
    bountyActionId: z.number(),
  }),
  execute: async (inputData, context) => {
    const bounty = await bountyActionService.getBountyAction(inputData.bountyActionId);

    if (!bounty.poidh_bounty_id) {
      throw new Error("Bounty not posted to poidh yet");
    }

    // Call poidh smart contract view function
    const claims = await poidhIntegrationService.getClaimsForBounty(
      parseInt(bounty.poidh_bounty_id),
      "base",
    );

    // Mark bounty as checked
    await bountyActionService.markChecked(inputData.bountyActionId);

    return { submissions: claims };
  },
});
