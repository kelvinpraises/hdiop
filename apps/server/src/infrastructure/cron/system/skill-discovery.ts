import cron from "node-cron";

import { skillDiscoveryService } from "@/services/system/skill/skill-discovery-service";

/**
 * Skill Discovery Cron Job
 *
 * Runs every 5 minutes to discover new skills from GitHub repository.
 */
const skillDiscoveryCron = {
  async start() {
    console.log("[skill-discovery-cron] Starting skill discovery cron job...");

    // Schedule the job to run every 5 minutes
    cron.schedule("*/5 * * * *", async () => {
      console.log("[skill-discovery-cron] Running skill discovery...");
      await this.runDiscovery();
    });

    // Run immediately on startup
    console.log("[skill-discovery-cron] Running initial skill discovery...");
    await this.runDiscovery();
  },

  async runDiscovery() {
    try {
      const result = await skillDiscoveryService.discoverSkills();

      console.log(
        `[skill-discovery-cron] Discovery completed: ${result.discovered} skills discovered, ` +
          `${result.new.length} new, ${result.updated.length} updated`,
      );

      if (result.errors.length > 0) {
        console.warn(
          `[skill-discovery-cron] Encountered ${result.errors.length} errors during discovery:`,
        );
        result.errors.forEach((err) => {
          console.warn(`  - ${err.folder}: ${err.error}`);
        });
      }
    } catch (error) {
      console.error("[skill-discovery-cron] Skill discovery failed:", error);
    }
  },
};

export default skillDiscoveryCron;
