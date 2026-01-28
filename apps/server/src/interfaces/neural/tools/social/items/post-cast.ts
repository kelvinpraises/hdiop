import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { farcasterService } from "@/services/system/farcaster-service";

export const postCastTool = createTool({
  id: "post-cast",
  description: "Post a new cast (tweet) to Farcaster",
  inputSchema: z.object({
    text: z.string().describe("The text content of the cast (max 320 characters)"),
  }),
  outputSchema: z.object({
    hash: z.string().describe("The hash of the posted cast"),
    success: z.boolean(),
  }),
  execute: async (inputData, context) => {
    try {
      const result = await farcasterService.publishCast(inputData.text);

      return {
        hash: result.hash,
        success: true,
      };
    } catch (error) {
      console.error("[post-cast] Error posting cast:", error);
      throw error;
    }
  },
});
