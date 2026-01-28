import { Worker } from "bullmq";
import path from "path";

import { mentionQueue } from "@/infrastructure/queue/config";

const processorPath = path.join(__dirname, "processor.js");

const worker = new Worker("mention-queue", processorPath, {
  connection: mentionQueue.opts.connection,
  concurrency: 5, // Handle multiple mentions simultaneously
  useWorkerThreads: true,
});

worker.on("completed", (job) => {
  console.log(`[mention] Job ${job.id} completed successfully`);
});

worker.on("failed", (job, err) => {
  if (job) {
    console.error(`[mention] Job ${job.id} failed: ${err.message}`, job.data);
  }
});

worker.on("error", (err) => {
  console.error("[mention] Worker error:", err);
});

export { worker as mentionWorker };
