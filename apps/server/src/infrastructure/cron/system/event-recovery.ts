import cron from "node-cron";

import { db } from "@/infrastructure/database/turso-connection";
import { enqueueScheduledEvent } from "@/utils/scheduled-events";

/**
 * Event Recovery Cron Job
 *
 * Runs daily at 3 AM to recover scheduled events from database state.
 * Ensures no events are lost after Redis restarts.
 */
const eventRecoveryCron = {
  async start() {
    console.log("[event-recovery-cron] Starting event recovery cron job...");

    // Schedule the job to run daily at 3 AM
    cron.schedule("0 3 * * *", async () => {
      console.log("[event-recovery-cron] Running scheduled event recovery...");
      await this.runRecovery();
    });

    // Run immediately on startup
    console.log("[event-recovery-cron] Running initial event recovery...");
    await this.runRecovery();
  },

  async runRecovery() {
    try {
      const events = [];

      // 1. Bounty deadlines (MONITORING status)
      const monitoringBounties = await db
        .selectFrom("bounty_actions")
        .where("status", "=", "MONITORING")
        .selectAll()
        .execute();

      for (const bounty of monitoringBounties) {
        events.push({
          eventType: "bounty.deadline",
          entityType: "bounty_action",
          entityId: bounty.id,
          dueAt: new Date(bounty.deadline),
          metadata: {
            portfolioId: bounty.portfolio_id,
            poidhBountyId: bounty.poidh_bounty_id,
          },
          description: `Evaluate submissions for bounty "${bounty.title}"`,
        });
      }

      // 2. Bounty expiries (past deadline, not terminal)
      const now = new Date();
      const expirableBounties = await db
        .selectFrom("bounty_actions")
        .where("deadline", "<", now)
        .where("status", "in", ["POSTED", "MONITORING", "EVALUATING"])
        .selectAll()
        .execute();

      for (const bounty of expirableBounties) {
        events.push({
          eventType: "bounty.expiry",
          entityType: "bounty_action",
          entityId: bounty.id,
          dueAt: new Date(),
          metadata: {
            portfolioId: bounty.portfolio_id,
            reason: "deadline_passed_no_winner",
          },
          description: `Expire bounty "${bounty.title}" - no winner selected`,
        });
      }

      // 3. Draft timeouts (DRAFTING for > 24 hours)
      const staleDrafts = await db
        .selectFrom("bounty_actions")
        .where("status", "=", "DRAFTING")
        .where("created_at", "<", new Date(Date.now() - 24 * 60 * 60 * 1000))
        .selectAll()
        .execute();

      for (const draft of staleDrafts) {
        events.push({
          eventType: "draft.timeout",
          entityType: "bounty_action",
          entityId: draft.id,
          dueAt: new Date(),
          metadata: {
            portfolioId: draft.portfolio_id,
          },
          description: `Clean up stale draft "${draft.title}"`,
        });
      }

      // Enqueue all events
      for (const event of events) {
        await enqueueScheduledEvent(event);
      }

      console.log(
        `[event-recovery-cron] Recovery completed: ${events.length} events re-enqueued`
      );
    } catch (error) {
      console.error("[event-recovery-cron] Event recovery failed:", error);
    }
  },
};

export default eventRecoveryCron;
