import type { BountyAction, BountyPortfolio } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";

/**
 * Scheduled Event Service
 *
 * Provides queries for scheduled event recovery and cron jobs.
 */
export const scheduledEventService = {
  /**
   * Get all bounties in MONITORING status (for deadline events)
   */
  async getMonitoringBounties(): Promise<BountyAction[]> {
    return (await db
      .selectFrom("bounty_actions")
      .where("status", "=", "MONITORING")
      .selectAll()
      .execute()) as BountyAction[];
  },

  /**
   * Get bounties past deadline that need expiry
   */
  async getExpirableBounties(): Promise<BountyAction[]> {
    const now = new Date();

    return (await db
      .selectFrom("bounty_actions")
      .where("deadline", "<", now)
      .where("status", "in", ["POSTED", "MONITORING", "EVALUATING"])
      .selectAll()
      .execute()) as BountyAction[];
  },

  /**
   * Get stale drafts (DRAFTING for more than X hours)
   */
  async getStaleDrafts(hoursOld: number): Promise<BountyAction[]> {
    const cutoffTime = new Date(Date.now() - hoursOld * 60 * 60 * 1000);

    return (await db
      .selectFrom("bounty_actions")
      .where("status", "=", "DRAFTING")
      .where("created_at", "<", cutoffTime)
      .selectAll()
      .execute()) as BountyAction[];
  },

  /**
   * Get all portfolios (for bounty cycler)
   */
  async getAllPortfolios(): Promise<BountyPortfolio[]> {
    return (await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .execute()) as BountyPortfolio[];
  },
};
