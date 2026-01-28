import cron from "node-cron";

import { db } from "@/infrastructure/database/turso-connection";
import { neuralAgent } from "@/interfaces/neural";
import { bountyActionService } from "@/services/bounty/bounty-action-service";

/**
 * Bounty Cycler Cron Job
 *
 * Runs daily at midnight to create new bounties for eligible portfolios.
 */
const bountyCyclerCron = {
  async start() {
    console.log("[bounty-cycler-cron] Starting bounty cycler cron job...");

    // Schedule the job to run daily at midnight
    cron.schedule("0 0 * * *", async () => {
      console.log("[bounty-cycler-cron] Running bounty creation cycle...");
      await this.runCycle();
    });
  },

  async runCycle() {
    try {
      const portfolios = await db.selectFrom("bounty_portfolios").selectAll().execute();

      let created = 0;
      for (const portfolio of portfolios) {
        // Check if can create (budget limits)
        const canCreate = await bountyActionService.canCreateBounty(portfolio.id);

        if (canCreate) {
          console.log(`[bounty-cycler-cron] Creating bounty for portfolio ${portfolio.id}`);
          const bountyActionId = await neuralAgent.createBounty(portfolio.id);

          if (bountyActionId > 0) {
            created++;

            // Update last_bounty_created_at
            await db
              .updateTable("bounty_portfolios")
              .set({ last_bounty_created_at: new Date() as any })
              .where("id", "=", portfolio.id)
              .execute();
          }
        }
      }

      console.log(`[bounty-cycler-cron] Cycle completed: ${created} bounties created`);
    } catch (error) {
      console.error("[bounty-cycler-cron] Bounty cycle failed:", error);
    }
  },
};

export default bountyCyclerCron;
