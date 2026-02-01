import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { db } from "@/infrastructure/database/turso-connection";
import { auditLogEmitter } from "@/infrastructure/events/audit-log-emitter";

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
    confidenceScore: z.number().min(0).max(1).optional().describe("How confident you are (0-1)"),
    isInternal: z.boolean().optional().describe("false = user can see this message, true = internal reasoning only (default: true)"),
  }),
  execute: async (inputData, context) => {
    const portfolioId = context?.requestContext?.get("portfolioId") as number;

    // Explicitly stringify content for SQLite (libsql doesn't auto-serialize JSON)
    const contentObj = { thought: inputData.thought };
    const contentJson = JSON.stringify(contentObj);

    const result = await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: portfolioId,
        bounty_action_id: inputData.bountyActionId,
        type: "AI_THOUGHT" as const,
        content: contentJson as any,
        confidence_score: inputData.confidenceScore || null,
        is_internal: inputData.isInternal ?? true,
      })
      .returning([
        "id",
        "portfolio_id",
        "bounty_action_id",
        "type",
        "content",
        "confidence_score",
        "is_internal",
        "created_at",
      ])
      .executeTakeFirstOrThrow();

    // Emit event for real-time updates
    auditLogEmitter.emitAuditLog(result as any);

    return { success: true, message: "Thought logged to audit trail" };
  },
});
