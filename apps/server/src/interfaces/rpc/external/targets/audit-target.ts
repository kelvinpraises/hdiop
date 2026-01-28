import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";
import { AuditLogType } from "@/infrastructure/database/schema";

/**
 * Audit RPC Target (External)
 * Provides read access to audit logs and user feedback
 */
export class AuditTarget extends RpcTarget {
  async getAuditLogs(params: {
    bountyActionId: number;
    includeInternal?: boolean;
  }): Promise<
    Array<{
      id: number;
      type: AuditLogType;
      content: Record<string, any>;
      confidenceScore: number | null;
      isInternal: boolean;
      createdAt: string;
    }>
  > {
    let query = db
      .selectFrom("audit_logs")
      .selectAll()
      .where("bounty_action_id", "=", params.bountyActionId)
      .orderBy("created_at", "asc");

    if (!params.includeInternal) {
      query = query.where("is_internal", "=", false);
    }

    const logs = await query.execute();

    return logs.map((log) => ({
      id: log.id,
      type: log.type,
      content: log.content as Record<string, any>,
      confidenceScore: log.confidence_score,
      isInternal: log.is_internal,
      createdAt: log.created_at.toISOString(),
    }));
  }

  async addUserFeedback(params: {
    bountyActionId: number;
    portfolioId: number;
    feedback: string;
  }): Promise<{ success: boolean }> {
    await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: params.portfolioId,
        bounty_action_id: params.bountyActionId,
        type: "USER_FEEDBACK",
        content: { feedback: params.feedback } as any,
        confidence_score: null,
        is_internal: false,
        created_at: new Date().toISOString(),
      })
      .execute();

    return { success: true };
  }
}
