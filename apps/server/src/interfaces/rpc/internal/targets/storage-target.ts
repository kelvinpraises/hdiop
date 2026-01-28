import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";

/**
 * Storage RPC Target (Internal)
 * Provides skill isolated storage access via Cap'n Web RPC
 */
export class StorageTarget extends RpcTarget {
  async getIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
  }): Promise<any | null> {
    const row = await db
      .selectFrom("skill_isolated_storage")
      .selectAll()
      .where("portfolio_id", "=", config.portfolioId)
      .where("provider_id", "=", config.providerId)
      .executeTakeFirst();

    if (!row) return null;

    return row.storage_json;
  }

  async setIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
    data: any;
  }): Promise<void> {
    await db
      .insertInto("skill_isolated_storage")
      .values({
        portfolio_id: config.portfolioId,
        provider_id: config.providerId,
        storage_json: config.data,
        updated_at: new Date().toISOString(),
      })
      .onConflict((oc) =>
        oc.columns(["portfolio_id", "provider_id"]).doUpdateSet({
          storage_json: config.data,
          updated_at: new Date().toISOString(),
        })
      )
      .execute();
  }

  async deleteIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
  }): Promise<void> {
    await db
      .deleteFrom("skill_isolated_storage")
      .where("portfolio_id", "=", config.portfolioId)
      .where("provider_id", "=", config.providerId)
      .execute();
  }
}
