import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { enqueueScheduledEvent } from "@/utils/scheduled-events";

export const scheduleAgentTask = createTool({
  id: "scheduleAgentTask",
  description: "Schedule a future task for yourself to resume later",
  inputSchema: z.object({
    taskDescription: z.string(),
    dueAt: z.string(), // ISO date
    contextToRemember: z.record(z.string(), z.any()).optional(),
  }),
  execute: async (inputData, context) => {
    const bountyActionId = context?.requestContext?.get("bountyActionId") as number;
    const portfolioId = context?.requestContext?.get("portfolioId") as number;

    await enqueueScheduledEvent({
      eventType: "agent.scheduled",
      entityType: "bounty_action",
      entityId: bountyActionId,
      dueAt: new Date(inputData.dueAt),
      metadata: {
        portfolioId,
        taskDescription: inputData.taskDescription,
        contextToRemember: inputData.contextToRemember,
      },
      description: inputData.taskDescription,
    });

    return {
      success: true,
      message: `Task scheduled for ${inputData.dueAt}`,
    };
  },
});
