import { EventEmitter } from "events";
import type { AuditLog } from "@/infrastructure/database/schema";

/**
 * Event Emitter for Audit Log Changes
 * Broadcasts when new audit logs are created
 */
class AuditLogEmitter extends EventEmitter {
  /**
   * Emit a new audit log event
   */
  emitAuditLog(auditLog: AuditLog) {
    // Emit to specific bounty action listeners
    if (auditLog.bounty_action_id) {
      this.emit(`audit-log:${auditLog.bounty_action_id}`, auditLog);
    }

    // Emit to portfolio listeners
    this.emit(`audit-log:portfolio:${auditLog.portfolio_id}`, auditLog);

    // Emit global event
    this.emit("audit-log", auditLog);
  }

  /**
   * Subscribe to audit logs for a specific bounty action
   */
  onBountyAuditLog(
    bountyActionId: number,
    callback: (auditLog: AuditLog) => void,
  ): () => void {
    const eventName = `audit-log:${bountyActionId}`;
    this.on(eventName, callback);

    // Return unsubscribe function
    return () => {
      this.off(eventName, callback);
    };
  }

  /**
   * Subscribe to audit logs for a specific portfolio
   */
  onPortfolioAuditLog(
    portfolioId: number,
    callback: (auditLog: AuditLog) => void,
  ): () => void {
    const eventName = `audit-log:portfolio:${portfolioId}`;
    this.on(eventName, callback);

    // Return unsubscribe function
    return () => {
      this.off(eventName, callback);
    };
  }
}

// Singleton instance
export const auditLogEmitter = new AuditLogEmitter();

