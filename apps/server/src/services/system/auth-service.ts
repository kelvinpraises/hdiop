import { sql } from "kysely";

import { db } from "@/infrastructure/database/turso-connection";
import { User } from "@/models/User";
import { farcasterService } from "@/services/system/farcaster-service";

export const authService = {
  /**
   * Verify Farcaster authentication
   * In production, this would verify a signature from the user
   * For now, we just validate the FID exists on Farcaster
   */
  async verifyFarcasterAuth(fid: number, signature?: string): Promise<User> {
    try {
      // Verify the user exists on Farcaster
      const farcasterUser = await farcasterService.getUser(fid);

      // Get or create user in our database
      const user = await this.getOrCreateUser(fid, farcasterUser.username);

      return user;
    } catch (error) {
      throw new Error(`Failed to verify Farcaster auth for FID ${fid}: ${error}`);
    }
  },

  /**
   * Get or create user by Farcaster FID
   */
  async getOrCreateUser(fid: number, username: string): Promise<User> {
    // Check if user exists
    const existingUser = await db
      .selectFrom("users")
      .selectAll()
      .where("fid", "=", fid)
      .executeTakeFirst();

    if (existingUser) {
      // Update username if changed
      if (existingUser.username !== username) {
        await db
          .updateTable("users")
          .set({
            username,
            updated_at: sql`CURRENT_TIMESTAMP`,
          })
          .where("id", "=", existingUser.id)
          .execute();

        return {
          ...existingUser,
          username,
        };
      }

      return existingUser;
    }

    // Create new user
    const result = await db
      .insertInto("users")
      .values({
        fid,
        username,
      })
      .returningAll()
      .executeTakeFirst();

    if (!result) {
      throw new Error(`Failed to create user for FID ${fid}`);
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
