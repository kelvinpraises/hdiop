import cron from "node-cron";

import { skillService } from "@/services/system/skill/skill-service";

/**
 * Skill Cleanup Cron Job
 *
 * Runs every 5 minutes to terminate unused skill processes.
 */
const skillCleanupCron = {
  async start() {
    console.log("[skill-cleanup-cron] Starting skill cleanup cron job...");

    // Schedule the job to run every 5 minutes
    cron.schedule("*/5 * * * *", async () => {
      console.log("[skill-cleanup-cron] Running skill cleanup...");
      await this.runCleanup();
    });

    // Run immediately on startup
    console.log("[skill-cleanup-cron] Running initial skill cleanup...");
    await this.runCleanup();
  },

  async runCleanup() {
    try {
      await skillService.cleanupUnusedSkills();
      console.log("[skill-cleanup-cron] Cleanup completed");
    } catch (error) {
      console.error("[skill-cleanup-cron] Skill cleanup failed:", error);
    }
  },
};

export default skillCleanupCron;
