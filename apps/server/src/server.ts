import cors from "cors";
import dotenv from "dotenv";
import express from "express";

import bountyCyclerCron from "@/infrastructure/cron/bounties/bounty-cycler";
import eventRecoveryCron from "@/infrastructure/cron/system/event-recovery";
import skillCleanupCron from "@/infrastructure/cron/system/skill-cleanup";
import skillDiscoveryCron from "@/infrastructure/cron/system/skill-discovery";
import "@/infrastructure/queue/mention/worker";
import "@/infrastructure/queue/scheduled-events/worker";
import { errorHandler } from "@/interfaces/api/middleware/errorHandler";
import bountiesRoutes from "@/interfaces/api/routes/bounties";
import farcasterWebhookRoutes from "@/interfaces/api/routes/farcaster-webhook";
import rpcRouter from "@/interfaces/rpc";

dotenv.config();

const app = express();

app.use(cors({ origin: true }));
app.use(
  express.json({
    // IMPORTANT: Preserve raw body for webhook signature validation
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  }),
);

// Use routes
app.use("/events/bounties", bountiesRoutes);
app.use("/webhooks/farcaster", farcasterWebhookRoutes);
app.use("/rpc", rpcRouter);

app.use(errorHandler);

const BACKEND_PORT = process.env.BACKEND_PORT || 4848;

if (!process.env.BACKEND_PORT) {
  console.warn(
    `[poidhly-server]: BACKEND_PORT is not set, using default port ${BACKEND_PORT}`,
  );
}

app.listen(BACKEND_PORT, async () => {
  console.log(`[poidhly-server]: running at http://localhost:${BACKEND_PORT}`);

  // Start crons
  eventRecoveryCron.start();
  bountyCyclerCron.start();
  skillCleanupCron.start();
  skillDiscoveryCron.start();
});
