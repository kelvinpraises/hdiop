import { SandboxedJob } from "bullmq";

import { neuralAgent } from "@/interfaces/neural";
import { farcasterService } from "@/services/system/farcaster-service";

interface MentionJobData {
  castHash: string;
  authorFid: number;
  text: string;
  parentHash?: string | null;
  parentUrl?: string | null;
  rootParentUrl?: string | null;
  threadHash?: string | null;
}

/**
 * Mention Processor
 * Handles Farcaster mentions via socialAgent
 */
module.exports = async (job: SandboxedJob<MentionJobData>) => {
  const { castHash, authorFid, text, parentHash, parentUrl, rootParentUrl, threadHash } = job.data;

  console.log(`[mention] Processing mention from FID ${authorFid}`);
  await job.log(`Processing mention: ${castHash}`);

  try {
    await job.updateProgress(25);

    // Fetch conversation context if this is a reply
    let conversationContext = null;
    if (parentHash || threadHash) {
      console.log(`[mention] Fetching conversation context for ${castHash}`);
      await job.log(`Fetching conversation context...`);
      
      try {
        conversationContext = await farcasterService.getConversationContext(castHash);
        console.log(`[mention] Got conversation context:`, {
          hasParent: !!conversationContext.parentCast,
          hasRoot: !!conversationContext.rootCast,
          hasChannel: !!conversationContext.channel,
          replyCount: conversationContext.recentReplies?.length || 0,
        });
      } catch (error) {
        console.warn(`[mention] Failed to fetch conversation context:`, error);
        await job.log(`Warning: Could not fetch full conversation context`);
      }
    }

    await job.updateProgress(50);
    await neuralAgent.handleMention(castHash, authorFid, text, conversationContext);
    await job.updateProgress(100);

    console.log(`[mention] Successfully processed mention ${castHash}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(
      `[mention] Failed to process mention ${castHash}:`,
      errorMessage
    );
    await job.log(`Mention processing failed: ${errorMessage}`);
    throw error;
  }
};
