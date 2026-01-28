import { Queue } from "bullmq";
import Redis from "ioredis";

const connection = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

export const mentionQueue = new Queue("mention-queue", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
  },
});

export const scheduledEventsQueue = new Queue("scheduled-events", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

process.on("SIGINT", async () => {
  await mentionQueue.close();
  await scheduledEventsQueue.close();
  connection.quit();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await mentionQueue.close();
  await scheduledEventsQueue.close();
  connection.quit();
  process.exit(0);
});

