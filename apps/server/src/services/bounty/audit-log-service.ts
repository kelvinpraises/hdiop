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
    const result = await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: data.portfolioId,
        bounty_action_id: data.bountyActionId,
        type: data.type,
        content: data.content,
        confidence_score: data.confidenceScore ?? null,
        is_internal: (data.isInternal ?? true) ? 1 : 0,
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
    console.log(`[AuditLogService] Fetching logs for bounty ${bountyActionId}, includeInternal: ${includeInternal}`);
    
    let query = db
      .selectFrom("audit_logs")
      .selectAll()
      .where("bounty_action_id", "=", bountyActionId)
      .orderBy("created_at", "asc");

    if (!includeInternal) {
      console.log(`[AuditLogService] Adding filter: is_internal = 0`);
      query = query.where("is_internal", "=", 0);
    } else {
      console.log(`[AuditLogService] Including all logs (internal and public)`);
    }

    const results = (await query.execute()) as AuditLog[];
    
    console.log(`[AuditLogService] Found ${results.length} logs for bounty ${bountyActionId}`);
    
    if (results.length > 0) {
      console.log(`[AuditLogService] First 3 logs:`, results.slice(0, 3).map(log => ({
        id: log.id,
        type: log.type,
        is_internal: log.is_internal,
        bounty_action_id: log.bounty_action_id,
        content_preview: typeof log.content === 'string' ? log.content.substring(0, 50) : JSON.stringify(log.content).substring(0, 50)
      })));
    } else {
      console.log(`[AuditLogService] No logs found. Checking if ANY logs exist for this bounty...`);
      
      // Check if there are ANY logs for this bounty (including internal)
      const allLogs = await db
        .selectFrom("audit_logs")
        .selectAll()
        .where("bounty_action_id", "=", bountyActionId)
        .execute();
      
      console.log(`[AuditLogService] Total logs (including internal): ${allLogs.length}`);
      if (allLogs.length > 0) {
        console.log(`[AuditLogService] Sample of all logs:`, allLogs.slice(0, 3).map(log => ({
          id: log.id,
          type: log.type,
          is_internal: log.is_internal,
        })));
      }
    }
    
    return results;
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
      query = query.where("is_internal", "=", 0);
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
