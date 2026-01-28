import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { poidhIntegrationService } from "@/services/system/poidh-integration-service";
import { enqueueScheduledEvent } from "@/utils/scheduled-events";

export const postBountyToPoidh = createTool({
  id: "postBountyToPoidh",
  description: "Publish bounty to poidh, escrow funds, update status to POSTED",
  inputSchema: z.object({
    bountyActionId: z.number(),
  }),
  execute: async (inputData, context) => {
    const bounty = await bountyActionService.getBountyAction(inputData.bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(bounty.portfolio_id);

    // Call poidh smart contract
    const { bountyId, txHash } = await poidhIntegrationService.createSoloBounty({
      name: bounty.title,
      description: bounty.description,
      amount: bounty.reward.toString(),
      walletAddress: portfolio.wallet_address as any,
      chain: "base",
    });

    // Update bounty with poidh details
    await bountyActionService.updateBountyAction(inputData.bountyActionId, {
      poidh_bounty_id: bountyId.toString(),
      poidh_url: poidhIntegrationService.getBountyUrl(bountyId, "base"),
    });

    // Transition to POSTED
    await bountyActionService.transitionStatus(inputData.bountyActionId, "POSTED");

    // Schedule deadline event
    await enqueueScheduledEvent({
      eventType: "bounty.deadline",
      entityType: "bounty_action",
      entityId: inputData.bountyActionId,
      dueAt: new Date(bounty.deadline),
      metadata: {
        portfolioId: bounty.portfolio_id,
        poidhBountyId: bountyId.toString(),
      },
      description: `Evaluate submissions for bounty "${bounty.title}"`,
    });

    // Transition to MONITORING
    await bountyActionService.transitionStatus(inputData.bountyActionId, "MONITORING");

    return {
      success: true,
      bountyId,
      txHash,
      poidhUrl: poidhIntegrationService.getBountyUrl(bountyId, "base"),
    };
  },
});
