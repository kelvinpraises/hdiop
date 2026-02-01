import type { AuditLog } from "@/infrastructure/database/schema";
import { auditLogEmitter } from "@/infrastructure/events/audit-log-emitter";
import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { authService } from "@/services/system/auth-service";
import { Request, Response } from "express";

const bountyController = {
  async streamBountyLogs(req: Request, res: Response) {
    const bountyActionId = parseInt(req.params.bountyActionId as string, 10);

    if (isNaN(bountyActionId)) {
      res.status(400).json({ error: "Invalid bountyActionId" });
      return;
    }

    const token = req.query.token as string;
    if (!token) {
      res.status(401).json({ error: "Not authorized, no token" });
      return;
    }

    try {
      const { portfolioId } = await authService.authenticateUser(token);

      const hasAccess = await bountyActionService.verifyBountyOwnership(
        bountyActionId,
        portfolioId,
      );

      if (!hasAccess) {
        res.status(404).json({ error: "Bounty not found or access denied" });
        return;
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.write(`data: ${JSON.stringify({ type: "connected", bountyActionId })}\n\n`);

      try {
        const existingLogs = await bountyActionService.getAuditLogsForBounty(
          bountyActionId,
          false,
        );

        for (const log of existingLogs) {
          const content =
            typeof log.content === "string" ? JSON.parse(log.content) : log.content;

          const sseData = {
            type: "audit-log",
            data: {
              id: log.id,
              type: log.type,
              content,
              confidenceScore: log.confidence_score,
              isInternal: log.is_internal,
              createdAt: log.created_at,
            },
          };
          res.write(`data: ${JSON.stringify(sseData)}\n\n`);
        }
      } catch (error) {
        console.error(
          `[SSE] Error fetching existing logs for bounty ${bountyActionId}:`,
          error,
        );
      }

      const unsubscribe = auditLogEmitter.onBountyAuditLog(
        bountyActionId,
        (auditLog: AuditLog) => {
          if (auditLog.is_internal) {
            return;
          }

          const content =
            typeof auditLog.content === "string"
              ? JSON.parse(auditLog.content)
              : auditLog.content;

          const sseData = {
            type: "audit-log",
            data: {
              id: auditLog.id,
              type: auditLog.type,
              content,
              confidenceScore: auditLog.confidence_score,
              isInternal: auditLog.is_internal,
              createdAt: auditLog.created_at,
            },
          };

          res.write(`data: ${JSON.stringify(sseData)}\n\n`);
        },
      );

      const heartbeatInterval = setInterval(() => {
        res.write(`: heartbeat\n\n`);
      }, 30000);

      req.on("close", () => {
        clearInterval(heartbeatInterval);
        unsubscribe();
        res.end();
      });
    } catch (error) {
      console.error("[SSE] Authentication or authorization failed:", error);
      res.status(401).json({ error: "Authentication failed" });
    }
  },
};

export default bountyController;
