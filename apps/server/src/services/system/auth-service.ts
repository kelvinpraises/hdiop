import { PrivyClient } from "@privy-io/server-auth";
import { sql } from "kysely";

import { db } from "@/infrastructure/database/turso-connection";
import { User } from "@/models/User";

const privy = new PrivyClient(
  process.env.PRIVY_APP_ID!,
  process.env.PRIVY_SECRET!
);

export const authService = {
  /**
   * Authenticate user with Privy access token
   * Extracts Farcaster FID from Privy user data
   */
  async authenticateUser(accessToken: string): Promise<{
    user: User;
    portfolioId: number;
  }> {
    try {
      // Verify Privy access token
      const claims = await privy.verifyAuthToken(accessToken);
      const privyDid = claims.userId;

      // Get full Privy user data to extract FID
      const privyUser = await privy.getUser(privyDid);

      // Extract Farcaster account
      const farcasterAccount = privyUser.linkedAccounts?.find(
        (account: any) => account.type === "farcaster"
      ) as any;

      if (!farcasterAccount) {
        throw new Error("No Farcaster account linked to Privy user");
      }

      const fid = farcasterAccount.fid as number;
      const username = (farcasterAccount.username as string) || `user-${fid}`;

      // Get or create user
      const user = await this.getOrCreateUser(privyDid, fid, username);

      // Get or create portfolio
      const portfolio = await this.getOrCreatePortfolio(user.id);

      return {
        user,
        portfolioId: portfolio.id,
      };
    } catch (error) {
      throw new Error(`Authentication failed: ${error}`);
    }
  },

  /**
   * Get or create user by Privy DID and Farcaster FID
   */
  async getOrCreateUser(
    privyDid: string,
    fid: number,
    username: string
  ): Promise<User> {
    // Check if user exists by Privy DID
    const existingUser = await db
      .selectFrom("users")
      .selectAll()
      .where("privy_did", "=", privyDid)
      .executeTakeFirst();

    if (existingUser) {
      // Update username/FID if changed
      if (existingUser.username !== username || existingUser.fid !== fid) {
        await db
          .updateTable("users")
          .set({
            username,
            fid,
            updated_at: sql`CURRENT_TIMESTAMP`,
          })
          .where("id", "=", existingUser.id)
          .execute();

        return {
          ...existingUser,
          username,
          fid,
        };
      }

      return existingUser;
    }

    // Create new user
    const result = await db
      .insertInto("users")
      .values({
        privy_did: privyDid,
        fid,
        username,
      })
      .returningAll()
      .executeTakeFirst();

    if (!result) {
      throw new Error(`Failed to create user for Privy DID ${privyDid}`);
    }

    return result;
  },

  /**
   * Get or create portfolio for user
   */
  async getOrCreatePortfolio(userId: number): Promise<{
    id: number;
    wallet_address: string;
    privy_wallet_id: string;
  }> {
    // Check if portfolio exists
    const existingPortfolio = await db
      .selectFrom("bounty_portfolios")
      .select(["id", "wallet_address", "privy_wallet_id"])
      .where("user_id", "=", userId)
      .executeTakeFirst();

    if (existingPortfolio) {
      return existingPortfolio;
    }

    // Create wallet via Privy
    const wallet = await privy.walletApi.createWallet({
      chainType: "ethereum",
    });

    // Create default policy
    const defaultPolicy = {
      creation_phase: {
        prompt: "Create engaging bounties that encourage community participation",
        skills: [],
      },
      evaluation_phase: {
        prompt: "Evaluate submissions fairly based on quality and creativity",
        skills: [],
      },
      decision_phase: {
        prompt: "Select the best submission that meets all requirements",
        skills: [],
      },
      budget_limits: {
        max_bounty_budget: 100,
        daily_limit: 500,
        monthly_limit: 5000,
      },
    };

    // Create portfolio
    const result = await db
      .insertInto("bounty_portfolios")
      .values({
        user_id: userId,
        wallet_address: wallet.address,
        privy_wallet_id: wallet.id,
        policy_json: JSON.stringify(defaultPolicy) as any,
        wallet_balances: JSON.stringify({}) as any,
      })
      .returning(["id", "wallet_address", "privy_wallet_id"])
      .executeTakeFirst();

    if (!result) {
      throw new Error(`Failed to create portfolio for user ${userId}`);
    }

    return result;
  },

  /**
   * Get user by ID
   */
  async getUserById(userId: number): Promise<User | undefined> {
    return await db
      .selectFrom("users")
      .selectAll()
      .where("id", "=", userId)
      .executeTakeFirst();
  },

  /**
   * Get user by FID
   */
  async getUserByFid(fid: number): Promise<User | undefined> {
    return await db
      .selectFrom("users")
      .selectAll()
      .where("fid", "=", fid)
      .executeTakeFirst();
  },

  /**
   * Get user by Privy DID
   */
  async getUserByPrivyDid(privyDid: string): Promise<User | undefined> {
    return await db
      .selectFrom("users")
      .selectAll()
      .where("privy_did", "=", privyDid)
      .executeTakeFirst();
  },

  /**
   * Delete user and all associated data
   */
  async deleteUser(userId: number): Promise<void> {
    // Delete user's portfolio (cascades to bounty_actions, audit_logs, notifications)
    await db
      .deleteFrom("bounty_portfolios")
      .where("user_id", "=", userId)
      .execute();

    // Delete user
    await db.deleteFrom("users").where("id", "=", userId).execute();
  },
};
