import { SandboxedJob } from "bullmq";

import { neuralAgent } from "@/interfaces/neural";

interface MentionJobData {
  castHash: string;
  authorFid: number;
  text: string;
}

/**
 * Mention Processor
 * Handles Farcaster mentions via socialAgent
 */
module.exports = async (job: SandboxedJob<MentionJobData>) => {
  const { castHash, authorFid, text } = job.data;

  console.log(`[mention] Processing mention from FID ${authorFid}`);
  await job.log(`Processing mention: ${castHash}`);

  try {
    await job.updateProgress(50);
    await neuralAgent.handleMention(castHash, authorFid, text);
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
