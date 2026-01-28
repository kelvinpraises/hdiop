import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { farcasterService } from "@/services/system/farcaster-service";

export const sendDmTool = createTool({
  id: "send-dm",
  description: "Send a direct message to a Farcaster user (placeholder - not yet supported)",
  inputSchema: z.object({
    recipientFid: z.number().describe("The FID of the recipient"),
    text: z.string().describe("The message text"),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (inputData, context) => {
    try {
      await farcasterService.sendDirectCast(inputData.recipientFid, inputData.text);

      return {
        success: true,
        message: "DM sent successfully",
      };
    } catch (error) {
      console.error("[send-dm] Error sending DM:", error);
      return {
        success: false,
        message: `Failed to send DM: ${error}`,
      };
    }
  },
});
