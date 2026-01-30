import { RpcTarget } from "capnweb";

import {
  AgxManifest,
  AuditLogType,
  BountyActionStatus,
  NotificationSeverity,
  NotificationType,
  PortfolioPolicy,
} from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";
import { neuralAgent } from "@/interfaces/neural";
import { bountyActionService } from "@/services/bounty/bounty-action-service";

/**
 * AuthenticatedSession RPC Target
 * Capability-based security - possession of this object proves authentication
 * All methods are scoped to the authenticated user
 */
export class AuthenticatedSession extends RpcTarget {
  constructor(
    private userId: number,
    private portfolioId: number,
  ) {
    super();
  }

  // ===== Portfolio Methods =====

  async getPortfolio(): Promise<{
    id: number;
    walletAddress: string;
    policy: PortfolioPolicy;
    walletBalances: Record<string, string>;
  }> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .where("id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    return {
      id: portfolio.id,
      walletAddress: portfolio.wallet_address,
      policy: portfolio.policy_json as PortfolioPolicy,
      walletBalances: portfolio.wallet_balances as Record<string, string>,
    };
  }

  async updatePolicy(params: { policy: PortfolioPolicy }): Promise<{ success: boolean }> {
    await db
      .updateTable("bounty_portfolios")
      .set({
        policy_json: params.policy as any,
        updated_at: new Date().toISOString(),
      })
      .where("id", "=", this.portfolioId)
      .execute();

    return { success: true };
  }

  async getWalletBalances(): Promise<Record<string, string>> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .select("wallet_balances")
      .where("id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    return portfolio.wallet_balances as Record<string, string>;
  }

  // ===== Bounty Methods =====

  async listBounties(params?: {
    status?: BountyActionStatus;
    limit?: number;
    offset?: number;
  }): Promise<
    Array<{
      id: number;
      status: BountyActionStatus;
      title: string;
      description: string;
      reward: number;
      rewardAsset: string;
      deadline: string;
      poidhUrl: string | null;
      createdAt: string;
    }>
  > {
    let query = db
      .selectFrom("bounty_actions")
      .select([
        "id",
        "status",
        "title",
        "description",
        "reward",
        "reward_asset",
        "deadline",
        "poidh_url",
        "created_at",
      ])
      .where("portfolio_id", "=", this.portfolioId)
      .orderBy("created_at", "desc");

    if (params?.status) {
      query = query.where("status", "=", params.status);
    }

    if (params?.limit) {
      query = query.limit(params.limit);
    }

    if (params?.offset) {
      query = query.offset(params.offset);
    }

    const bounties = await query.execute();

    return bounties.map((b) => ({
      id: b.id,
      status: b.status,
      title: b.title,
      description: b.description,
      reward: b.reward,
      rewardAsset: b.reward_asset,
      deadline: b.deadline.toISOString(),
      poidhUrl: b.poidh_url,
      createdAt: b.created_at.toISOString(),
    }));
  }

  async getBountyDetails(params: { bountyActionId: number }): Promise<{
    id: number;
    portfolioId: number;
    status: BountyActionStatus;
    title: string;
    description: string;
    requirements: string;
    reward: number;
    rewardAsset: string;
    deadline: string;
    poidhUrl: string | null;
    poidhBountyId: string | null;
    isPublicQueryable: boolean;
    createdAt: string;
    postedAt: string | null;
    completedAt: string | null;
  }> {
    const bounty = await db
      .selectFrom("bounty_actions")
      .selectAll()
      .where("id", "=", params.bountyActionId)
      .where("portfolio_id", "=", this.portfolioId) // Security: ensure user owns bounty
      .executeTakeFirstOrThrow();

    return {
      id: bounty.id,
      portfolioId: bounty.portfolio_id,
      status: bounty.status,
      title: bounty.title,
      description: bounty.description,
      requirements: bounty.requirements,
      reward: bounty.reward,
      rewardAsset: bounty.reward_asset,
      deadline: bounty.deadline.toISOString(),
      poidhUrl: bounty.poidh_url,
      poidhBountyId: bounty.poidh_bounty_id,
      isPublicQueryable: bounty.is_public_queryable,
      createdAt: bounty.created_at.toISOString(),
      postedAt: bounty.posted_at?.toISOString() ?? null,
      completedAt: bounty.completed_at?.toISOString() ?? null,
    };
  }

  async cancelBounty(params: { bountyActionId: number }): Promise<{ success: boolean }> {
    // Verify ownership
    const bounty = await db
      .selectFrom("bounty_actions")
      .select("id")
      .where("id", "=", params.bountyActionId)
      .where("portfolio_id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    await bountyActionService.transitionStatus(params.bountyActionId, "CANCELLED");

    return { success: true };
  }

  async interruptBounty(params: {
    bountyActionId: number;
    instruction: string;
  }): Promise<{ success: boolean }> {
    // Verify ownership
    const bounty = await db
      .selectFrom("bounty_actions")
      .select("id")
      .where("id", "=", params.bountyActionId)
      .where("portfolio_id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    const interrupted = neuralAgent.interruptBountyAction(params.bountyActionId);

    return { success: interrupted };
  }

  async requestBountyCreation(params: { prompt: string }): Promise<{ bountyActionId: number }> {
    // Create bounty with user prompt
    const bountyActionId = await neuralAgent.createBounty(this.portfolioId, params.prompt);

    if (bountyActionId <= 0) {
      throw new Error("Failed to create bounty - check budget limits or policy configuration");
    }

    return { bountyActionId };
  }

  // ===== Audit Methods =====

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
    // Verify bounty ownership
    const bounty = await db
      .selectFrom("bounty_actions")
      .select("id")
      .where("id", "=", params.bountyActionId)
      .where("portfolio_id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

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
    feedback: string;
  }): Promise<{ success: boolean }> {
    // Verify bounty ownership
    const bounty = await db
      .selectFrom("bounty_actions")
      .select("id")
      .where("id", "=", params.bountyActionId)
      .where("portfolio_id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: this.portfolioId,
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

  // ===== Notification Methods =====

  async getNotifications(params?: { unreadOnly?: boolean; limit?: number }): Promise<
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
      .where("portfolio_id", "=", this.portfolioId)
      .orderBy("created_at", "desc");

    if (params?.unreadOnly) {
      query = query.where("is_read", "=", false);
    }

    if (params?.limit) {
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

  async markNotificationRead(params: {
    notificationId: number;
  }): Promise<{ success: boolean }> {
    // Verify notification ownership
    const notification = await db
      .selectFrom("notifications")
      .select("id")
      .where("id", "=", params.notificationId)
      .where("portfolio_id", "=", this.portfolioId)
      .executeTakeFirstOrThrow();

    await db
      .updateTable("notifications")
      .set({ is_read: true })
      .where("id", "=", params.notificationId)
      .execute();

    return { success: true };
  }

  // ===== Skill Methods =====

  async listAvailableSkills(params?: { limit?: number; offset?: number }): Promise<
    Array<{
      id: string;
      name: string;
      version: string;
      providerId: string;
      author: string;
      description: string;
      features: string[];
      sourceUrl: string;
    }>
  > {
    let query = db
      .selectFrom("skill_registry")
      .select([
        "id",
        "name",
        "version",
        "provider_id",
        "author",
        "agx_manifest",
        "source_url",
      ])
      .orderBy("name", "asc");

    if (params?.limit) {
      query = query.limit(params.limit);
    }

    if (params?.offset) {
      query = query.offset(params.offset);
    }

    const skills = await query.execute();

    return skills.map((s) => {
      const manifest = s.agx_manifest as AgxManifest;
      return {
        id: s.id,
        name: s.name,
        version: s.version,
        providerId: s.provider_id,
        author: s.author,
        description: manifest.description,
        features: manifest.features || [],
        sourceUrl: s.source_url,
      };
    });
  }

  async getSkillDetails(params: { skillId: string }): Promise<{
    id: string;
    name: string;
    version: string;
    providerId: string;
    author: string;
    logicPath: string;
    agxManifest: AgxManifest;
    sourceUrl: string;
    discoveredAt: string;
    lastValidatedAt: string;
  }> {
    const skill = await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("id", "=", params.skillId)
      .executeTakeFirstOrThrow();

    return {
      id: skill.id,
      name: skill.name,
      version: skill.version,
      providerId: skill.provider_id,
      author: skill.author,
      logicPath: skill.logic_path,
      agxManifest: skill.agx_manifest as AgxManifest,
      sourceUrl: skill.source_url,
      discoveredAt: skill.discovered_at.toISOString(),
      lastValidatedAt: skill.last_validated_at.toISOString(),
    };
  }

  // ===== Account Methods =====

  async deleteAccount(): Promise<{ success: boolean }> {
    // Delete user's portfolio (cascades to bounty_actions, audit_logs, notifications)
    await db.deleteFrom("bounty_portfolios").where("user_id", "=", this.userId).execute();

    // Delete user
    await db.deleteFrom("users").where("id", "=", this.userId).execute();

    return { success: true };
  }
}
