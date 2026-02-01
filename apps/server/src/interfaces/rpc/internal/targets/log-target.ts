import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";

/**
 * Log RPC Target (Internal)
 * Allows skills to attach UI visualizations to agent logs
 */
export class LogTarget extends RpcTarget {
  async logAttachment(params: {
    portfolioId: number;
    bountyActionId: number | null;
    type: 'ui';
    title: string;
    summary: string | null;
    url: string;
    data: Record<string, any>;
  }): Promise<void> {
    // Explicitly stringify content for SQLite
    const contentJson = JSON.stringify({
      attachmentType: params.type,
      title: params.title,
      summary: params.summary,
      url: params.url,
      data: params.data,
    });
    
    await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: params.portfolioId,
        bounty_action_id: params.bountyActionId,
        type: "SKILL_UI_ATTACHMENT",
        content: contentJson as any,
        confidence_score: null,
        is_internal: false, // Attachments are visible to users
      })
      .execute();
  }
}
