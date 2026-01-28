import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { farcasterService } from "@/services/system/farcaster-service";

export const replyToCastTool = createTool({
  id: "reply-to-cast",
  description: "Reply to a cast (tweet) on Farcaster",
  inputSchema: z.object({
    text: z.string().describe("The reply text (max 320 characters)"),
    parentHash: z.string().describe("The hash of the cast to reply to"),
  }),
  outputSchema: z.object({
    hash: z.string().describe("The hash of the reply cast"),
    success: z.boolean(),
  }),
  execute: async (inputData, context) => {
    try {
      const result = await farcasterService.publishCast(
        inputData.text,
        inputData.parentHash
      );

      return {
        hash: result.hash,
        success: true,
      };
    } catch (error) {
      console.error("[reply-to-cast] Error replying to cast:", error);
      throw error;
    }
  },
});
