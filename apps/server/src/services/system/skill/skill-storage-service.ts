import { db } from "@/infrastructure/database/turso-connection";

/**
 * Skill Storage Service
 *
 * Provides isolated storage for skills per portfolio.
 */
export const skillStorageService = {
  /**
   * Get isolated storage for a skill
   */
  async getIsolatedStorage(portfolioId: number, providerId: string): Promise<any | null> {
    const row = await db
      .selectFrom("skill_isolated_storage")
      .selectAll()
      .where("portfolio_id", "=", portfolioId)
      .where("provider_id", "=", providerId)
      .executeTakeFirst();

    if (!row) return null;

    return row.storage_json;
  },

  /**
   * Set isolated storage for a skill (upsert)
   */
  async setIsolatedStorage(
    portfolioId: number,
    providerId: string,
    data: any,
  ): Promise<void> {
    await db
      .insertInto("skill_isolated_storage")
      .values({
        portfolio_id: portfolioId,
        provider_id: providerId,
        storage_json: data,
        updated_at: new Date().toISOString(),
      })
      .onConflict((oc) =>
        oc.columns(["portfolio_id", "provider_id"]).doUpdateSet({
          storage_json: data,
          updated_at: new Date().toISOString(),
        }),
      )
      .execute();
  },

  /**
   * Delete isolated storage for a skill
   */
  async deleteIsolatedStorage(portfolioId: number, providerId: string): Promise<void> {
    await db
      .deleteFrom("skill_isolated_storage")
      .where("portfolio_id", "=", portfolioId)
      .where("provider_id", "=", providerId)
      .execute();
  },
};
