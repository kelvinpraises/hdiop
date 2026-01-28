import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";
import { NotificationType, NotificationSeverity } from "@/infrastructure/database/schema";

/**
 * Notification RPC Target (External)
 * Handles user notifications
 */
export class NotificationTarget extends RpcTarget {
  async getNotifications(params: {
    portfolioId: number;
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<
    Array<{
      id: number;
      type: NotificationType;
      message: string;
      severity: NotificationSeverity;
      isRead: boolean;
      metadata: Record<string, any>;
      createdAt: string;
    }>
  > {
    let query = db
      .selectFrom("notifications")
      .selectAll()
      .where("portfolio_id", "=", params.portfolioId)
      .orderBy("created_at", "desc");

    if (params.unreadOnly) {
      query = query.where("is_read", "=", false);
    }

    if (params.limit) {
      query = query.limit(params.limit);
    }

    const notifications = await query.execute();

    return notifications.map((n) => ({
      id: n.id,
      type: n.type,
      message: n.message,
      severity: n.severity,
      isRead: n.is_read,
      metadata: n.metadata as Record<string, any>,
      createdAt: n.created_at.toISOString(),
    }));
  }

  async markNotificationRead(params: { notificationId: number }): Promise<{ success: boolean }> {
    await db
      .updateTable("notifications")
      .set({ is_read: true })
      .where("id", "=", params.notificationId)
      .execute();

    return { success: true };
  }
}
