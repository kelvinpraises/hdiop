import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";
import { PortfolioPolicy } from "@/infrastructure/database/schema";

/**
 * Portfolio RPC Target (External)
 * Handles portfolio and policy management
 */
export class PortfolioTarget extends RpcTarget {
  async getPortfolio(params: { userId: number }): Promise<{
    id: number;
    walletAddress: string;
    policy: PortfolioPolicy;
    walletBalances: Record<string, string>;
  }> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .where("user_id", "=", params.userId)
      .executeTakeFirstOrThrow();

    return {
      id: portfolio.id,
      walletAddress: portfolio.wallet_address,
      policy: portfolio.policy_json as PortfolioPolicy,
      walletBalances: portfolio.wallet_balances as Record<string, string>,
    };
  }

  async updatePolicy(params: {
    portfolioId: number;
    policy: PortfolioPolicy;
  }): Promise<{ success: boolean }> {
    await db
      .updateTable("bounty_portfolios")
      .set({
        policy_json: params.policy as any,
        updated_at: new Date().toISOString(),
      })
      .where("id", "=", params.portfolioId)
      .execute();

    return { success: true };
  }

  async getWalletBalances(params: {
    portfolioId: number;
  }): Promise<Record<string, string>> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .select("wallet_balances")
      .where("id", "=", params.portfolioId)
      .executeTakeFirstOrThrow();

    return portfolio.wallet_balances as Record<string, string>;
  }
}
