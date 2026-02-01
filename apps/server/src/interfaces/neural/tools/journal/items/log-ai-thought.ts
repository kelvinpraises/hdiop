import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { auditLogService } from "@/services/bounty/audit-log-service";

export const logAIThought = createTool({
  id: "logAIThought",
  description: `Log your reasoning and communicate with users.
  
  Use isInternal=false to send messages that users can see (questions, updates, explanations).
  Use isInternal=true for internal reasoning that users don't need to see.
  
  Examples:
  - isInternal=false: "I need more information about your target audience. Who should this bounty appeal to?"
  - isInternal=false: "I've analyzed the market and found that photo bounties perform 30% better on weekends."
  - isInternal=true: "Calculating optimal reward based on historical data..."
  - isInternal=true: "Evaluating submission #3 against criteria..."`,
  inputSchema: z.object({
    bountyActionId: z.number(),
    thought: z.string().describe("Your message or reasoning"),
    confidenceScore: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("How confident you are (0-1)"),
    isInternal: z
      .boolean()
      .optional()
      .describe(
        "false = user can see this message, true = internal reasoning only (default: true)",
      ),
  }),
  execute: async (inputData, context) => {
    const portfolioId = context?.requestContext?.get("portfolioId") as number;

    await auditLogService.createAuditLog({
      portfolioId,
      bountyActionId: inputData.bountyActionId,
      type: "AI_THOUGHT",
      content: { thought: inputData.thought },
      confidenceScore: inputData.confidenceScore,
      isInternal: inputData.isInternal ?? true,
    });

    return { success: true, message: "Thought logged to audit trail" };
  },
});
