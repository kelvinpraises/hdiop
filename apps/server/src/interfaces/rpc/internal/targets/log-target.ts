import { RpcTarget } from "capnweb";

import { auditLogService } from "@/services/bounty/audit-log-service";

/**
 * Log RPC Target (Internal)
 * Allows skills to attach UI visualizations to agent logs
 */
export class LogTarget extends RpcTarget {
  async logAttachment(params: {
    portfolioId: number;
    bountyActionId: number | null;
    type: "ui";
    title: string;
    summary: string | null;
    url: string;
    data: Record<string, any>;
  }): Promise<void> {
    await auditLogService.createAuditLog({
      portfolioId: params.portfolioId,
      bountyActionId: params.bountyActionId,
      type: "SKILL_UI_ATTACHMENT",
      content: {
        attachmentType: params.type,
        title: params.title,
        summary: params.summary,
        url: params.url,
        data: params.data,
      },
      isInternal: false, // Attachments are visible to users
    });
  }
}
