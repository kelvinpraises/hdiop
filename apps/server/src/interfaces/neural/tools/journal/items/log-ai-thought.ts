import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { db } from "@/infrastructure/database/turso-connection";

export const logAIThought = createTool({
  id: "logAIThought",
  description: "Log internal reasoning for transparency and debugging",
  inputSchema: z.object({
    bountyActionId: z.number(),
    thought: z.string(),
    confidenceScore: z.number().min(0).max(1).optional(),
    isInternal: z.boolean().optional(),
  }),
  execute: async (inputData, context) => {
    const portfolioId = context?.requestContext?.get("portfolioId") as number;

    await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: portfolioId,
        bounty_action_id: inputData.bountyActionId,
        type: "AI_THOUGHT" as const,
        content: { thought: inputData.thought } as any,
        confidence_score: inputData.confidenceScore || null,
        is_internal: inputData.isInternal ?? true,
      })
      .execute();

    return { success: true, message: "Thought logged to audit trail" };
  },
});
