import type { BountyPortfolio, PortfolioPolicy } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";

/**
 * Portfolio Service
 *
 * Centralized service for bounty portfolio operations.
 */
export const portfolioService = {
  /**
   * Get a portfolio by ID
   */
  async getPortfolio(portfolioId: number): Promise<BountyPortfolio> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .where("id", "=", portfolioId)
      .executeTakeFirstOrThrow();

    return portfolio as BountyPortfolio;
  },

  /**
   * Get portfolio with parsed policy
   */
  async getPortfolioWithPolicy(
    portfolioId: number,
  ): Promise<BountyPortfolio & { policy_json: PortfolioPolicy }> {
    const portfolio = await this.getPortfolio(portfolioId);

    const policy =
      typeof portfolio.policy_json === "string"
        ? JSON.parse(portfolio.policy_json)
        : portfolio.policy_json;

    return {
      ...portfolio,
      policy_json: policy as PortfolioPolicy,
    };
  },

  /**
   * Update portfolio policy
   */
  async updatePolicy(portfolioId: number, policy: PortfolioPolicy): Promise<void> {
    await db
      .updateTable("bounty_portfolios")
      .set({
        policy_json: policy as any,
        updated_at: new Date().toISOString(),
      })
      .where("id", "=", portfolioId)
      .execute();
  },

  /**
   * Update wallet balances
   */
  async updateWalletBalances(
    portfolioId: number,
    balances: Record<string, string>,
  ): Promise<void> {
    await db
      .updateTable("bounty_portfolios")
      .set({
        wallet_balances: balances as any,
        updated_at: new Date().toISOString(),
      })
      .where("id", "=", portfolioId)
      .execute();
  },

  /**
   * Update last bounty created timestamp
   */
  async updateLastBountyCreated(portfolioId: number): Promise<void> {
    await db
      .updateTable("bounty_portfolios")
      .set({
        last_bounty_created_at: new Date() as any,
        updated_at: new Date().toISOString(),
      })
      .where("id", "=", portfolioId)
      .execute();
  },

  /**
   * List all portfolios
   */
  async listPortfolios(): Promise<BountyPortfolio[]> {
    return (await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .execute()) as BountyPortfolio[];
  },

  /**
   * Delete portfolio (cascades to user)
   */
  async deletePortfolio(portfolioId: number, userId: number): Promise<void> {
    // Delete portfolio first (will cascade to related records via DB constraints)
    await db
      .deleteFrom("bounty_portfolios")
      .where("id", "=", portfolioId)
      .where("user_id", "=", userId)
      .execute();

    // Delete user
    await db.deleteFrom("users").where("id", "=", userId).execute();
  },
};
