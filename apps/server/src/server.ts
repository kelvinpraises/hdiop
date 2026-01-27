import cors from "cors";
import dotenv from "dotenv";
import express from "express";

import { errorHandler } from "@/interfaces/api/middleware/errorHandler";
import farcasterWebhookRoutes from "@/interfaces/api/routes/farcaster-webhook";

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
app.use("/webhooks/farcaster", farcasterWebhookRoutes);

app.use(errorHandler);

const BACKEND_PORT = process.env.BACKEND_PORT || 4848;

if (!process.env.BACKEND_PORT) {
  console.warn(
    `[poidhly-server]: BACKEND_PORT is not set, using default port ${BACKEND_PORT}`,
  );
}

app.listen(BACKEND_PORT, async () => {
  console.log(`[poidhly-server]: running at http://localhost:${BACKEND_PORT}`);

  // TODO: Start crons
  // skillCleanup.start();
  // skillDiscoveryCron.start();
  // bountyCycler.start();
  // bountyExpiry.start();
  // walletBalanceSync.start();
  // lowFundsMonitor.start();
});
