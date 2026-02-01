import type { AuditLog, AuditLogType } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";
import { auditLogEmitter } from "@/infrastructure/events/audit-log-emitter";

/**
 * Audit Log Service
 *
 * Centralized service for all audit log operations.
 * Guarantees event emission for real-time updates.
 */
export const auditLogService = {
  /**
   * Create a new audit log entry
   * Automatically emits event for real-time updates
   */
  async createAuditLog(data: {
    portfolioId: number;
    bountyActionId: number | null;
    type: AuditLogType;
    content: Record<string, any>;
    confidenceScore?: number;
    isInternal?: boolean;
  }): Promise<AuditLog> {
    // Explicitly stringify content for SQLite (libsql doesn't auto-serialize JSON)
    const contentJson = JSON.stringify(data.content);

    const result = await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: data.portfolioId,
        bounty_action_id: data.bountyActionId,
        type: data.type,
        content: contentJson as any,
        confidence_score: data.confidenceScore ?? null,
        is_internal: data.isInternal ?? true,
        created_at: new Date().toISOString(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Always emit event after successful insert
    auditLogEmitter.emitAuditLog(result as any);

    return result as AuditLog;
  },

  /**
   * Get audit logs for a specific bounty action
   */
  async getAuditLogsForBounty(
    bountyActionId: number,
    includeInternal = false,
  ): Promise<AuditLog[]> {
    let query = db
      .selectFrom("audit_logs")
      .selectAll()
      .where("bounty_action_id", "=", bountyActionId)
      .orderBy("created_at", "asc");

    if (!includeInternal) {
      query = query.where("is_internal", "=", false);
    }

    return (await query.execute()) as AuditLog[];
  },

  /**
   * Get audit logs for a portfolio
   */
  async getAuditLogsForPortfolio(
    portfolioId: number,
    options?: { limit?: number; offset?: number; includeInternal?: boolean },
  ): Promise<AuditLog[]> {
    let query = db
      .selectFrom("audit_logs")
      .selectAll()
      .where("portfolio_id", "=", portfolioId)
      .orderBy("created_at", "desc");

    if (!options?.includeInternal) {
      query = query.where("is_internal", "=", false);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    if (options?.offset) {
      query = query.offset(options.offset);
    }

    return (await query.execute()) as AuditLog[];
  },
};
