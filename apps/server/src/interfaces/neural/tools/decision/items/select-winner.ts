import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { poidhIntegrationService } from "@/services/system/poidh-integration-service";

export const selectWinner = createTool({
  id: "selectWinner",
  description: "Select winning submission and accept claim on poidh (triggers payment)",
  inputSchema: z.object({
    bountyActionId: z.number(),
    claimId: z.number(),
    reasoning: z.string(),
  }),
  execute: async (inputData, context) => {
    const bounty = await bountyActionService.getBountyAction(inputData.bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(bounty.portfolio_id);

    // Accept claim on poidh (this credits winner's pendingWithdrawals)
    const { txHash } = await poidhIntegrationService.acceptClaim({
      bountyId: parseInt(bounty.poidh_bounty_id!),
      claimId: inputData.claimId,
      walletAddress: portfolio.wallet_address as any,
      chain: "base",
    });

    // Transition to PAID (poidh handles payment automatically)
    await bountyActionService.transitionStatus(inputData.bountyActionId, "PAID");

    return { success: true, txHash, reasoning: inputData.reasoning };
  },
});
