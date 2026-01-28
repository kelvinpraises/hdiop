import { SandboxedJob } from "bullmq";

import { neuralAgent } from "@/interfaces/neural";
import type { ScheduledEvent } from "@/types/scheduled-event";

/**
 * Scheduled Events Processor
 * Routes events to appropriate handlers
 */
module.exports = async (job: SandboxedJob<ScheduledEvent>) => {
  const event: ScheduledEvent = job.data;

  console.log(
    `[scheduled-events] Processing: ${event.eventType} for ${event.entityType}:${event.entityId}`,
  );
  await job.log(`Event: ${event.description || event.eventType}`);

  try {
    // Route to appropriate handler
    switch (event.eventType) {
      case "bounty.deadline":
        await job.updateProgress(25);
        await neuralAgent.evaluateAndSelectWinner(event.entityId);
        await job.updateProgress(100);
        break;

      case "bounty.expiry":
        await job.updateProgress(50);
        await neuralAgent.expireBounty(event.entityId);
        await job.updateProgress(100);
        break;

      case "draft.timeout":
        await job.updateProgress(50);
        await neuralAgent.cancelDraft(event.entityId);
        await job.updateProgress(100);
        break;

      case "agent.scheduled":
        await job.updateProgress(25);
        await neuralAgent.resumeAgentTask(event);
        await job.updateProgress(100);
        break;

      default:
        console.warn(`[scheduled-events] Unknown event type: ${event.eventType}`);
        await job.log(`Unknown event type: ${event.eventType}`);
    }

    console.log(
      `[scheduled-events] Successfully processed ${event.eventType} for ${event.entityType}:${event.entityId}`,
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(
      `[scheduled-events] Failed to process ${event.eventType}:`,
      errorMessage,
    );
    await job.log(`Processing failed: ${errorMessage}`);
    throw error;
  }
};
