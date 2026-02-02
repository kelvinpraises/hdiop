import { RpcTarget } from "capnweb";

import {
  AgxManifest,
  AuditLogType,
  BountyActionStatus,
  NotificationSeverity,
  NotificationType,
  PortfolioPolicy,
} from "@/infrastructure/database/schema";
import { neuralAgent } from "@/interfaces/neural";
import { auditLogService } from "@/services/bounty/audit-log-service";
import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { portfolioService } from "@/services/bounty/portfolio-service";
import { notificationService } from "@/services/system/notification-service";
import { skillRegistryService } from "@/services/system/skill/skill-registry-service";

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
    const portfolio = await portfolioService.getPortfolio(this.portfolioId);

    const policy =
      typeof portfolio.policy_json === "string"
        ? JSON.parse(portfolio.policy_json)
        : portfolio.policy_json;

    const walletBalances =
      typeof portfolio.wallet_balances === "string"
        ? JSON.parse(portfolio.wallet_balances)
        : portfolio.wallet_balances;

    return {
      id: portfolio.id,
      walletAddress: portfolio.wallet_address,
      policy: policy as PortfolioPolicy,
      walletBalances: walletBalances as Record<string, string>,
    };
  }

  async updatePolicy(params: { policy: PortfolioPolicy }): Promise<{ success: boolean }> {
    await portfolioService.updatePolicy(this.portfolioId, params.policy);
    return { success: true };
  }

  async getWalletBalances(): Promise<Record<string, string>> {
    const portfolio = await portfolioService.getPortfolio(this.portfolioId);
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
    const bounties = await bountyActionService.listBountiesForPortfolio(
      this.portfolioId,
      params,
    );

    return bounties.map((b) => ({
      id: b.id,
      status: b.status,
      title: b.title,
      description: b.description,
      reward: b.reward,
      rewardAsset: b.reward_asset,
      deadline: b.deadline instanceof Date ? b.deadline.toISOString() : b.deadline,
      poidhUrl: b.poidh_url,
      createdAt: b.created_at instanceof Date ? b.created_at.toISOString() : b.created_at,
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
    console.log("[RPC] getBountyDetails called with:", params);
    
    const bounty = await bountyActionService.getBountyAction(params.bountyActionId);
    console.log("[RPC] Found bounty:", bounty);

    // Verify ownership
    if (bounty.portfolio_id !== this.portfolioId) {
      console.error(
        `[RPC] Ownership mismatch: bounty.portfolio_id=${bounty.portfolio_id}, this.portfolioId=${this.portfolioId}`
      );
      throw new Error("Unauthorized: Bounty does not belong to this portfolio");
    }

    // Handle deadline - it might be a Date object or a string
    const deadlineStr = bounty.deadline instanceof Date 
      ? bounty.deadline.toISOString() 
      : bounty.deadline;
    
    const createdAtStr = bounty.created_at instanceof Date
      ? bounty.created_at.toISOString()
      : bounty.created_at;
    
    const postedAtStr = bounty.posted_at 
      ? (bounty.posted_at instanceof Date ? bounty.posted_at.toISOString() : bounty.posted_at)
      : null;
    
    const completedAtStr = bounty.completed_at
      ? (bounty.completed_at instanceof Date ? bounty.completed_at.toISOString() : bounty.completed_at)
      : null;

    return {
      id: bounty.id,
      portfolioId: bounty.portfolio_id,
      status: bounty.status,
      title: bounty.title,
      description: bounty.description,
      requirements: bounty.requirements,
      reward: bounty.reward,
      rewardAsset: bounty.reward_asset,
      deadline: deadlineStr,
      poidhUrl: bounty.poidh_url,
      poidhBountyId: bounty.poidh_bounty_id,
      isPublicQueryable: bounty.is_public_queryable,
      createdAt: createdAtStr,
      postedAt: postedAtStr,
      completedAt: completedAtStr,
    };
  }

  async cancelBounty(params: { bountyActionId: number }): Promise<{ success: boolean }> {
    await bountyActionService.transitionStatus(params.bountyActionId, "CANCELLED");
    return { success: true };
  }

  async interruptBounty(params: {
    bountyActionId: number;
    instruction: string;
  }): Promise<{ success: boolean }> {
    const interrupted = neuralAgent.interruptBountyAction(params.bountyActionId);
    return { success: interrupted };
  }

  async requestBountyCreation(params: {
    prompt: string;
  }): Promise<{ bountyActionId: number }> {
    console.log("[RPC] requestBountyCreation called for portfolio:", this.portfolioId);
    console.log("[RPC] Prompt:", params.prompt);
    
    // Create bounty with user prompt
    const bountyActionId = await neuralAgent.createBounty(this.portfolioId, params.prompt);

    console.log("[RPC] Bounty created with ID:", bountyActionId);

    if (bountyActionId <= 0) {
      throw new Error(
        "Failed to create bounty - check budget limits or policy configuration",
      );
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
    console.log(`[RPC getAuditLogs] bountyActionId: ${params.bountyActionId}, includeInternal: ${params.includeInternal}`);
    
    const logs = await auditLogService.getAuditLogsForBounty(
      params.bountyActionId,
      params.includeInternal ?? false,
    );

    console.log(`[RPC getAuditLogs] Retrieved ${logs.length} logs from service`);

    return logs.map((log) => {
      const content =
        typeof log.content === "string" ? JSON.parse(log.content) : log.content;

      // created_at is already a string from SQLite, not a Date object
      const createdAt = typeof log.created_at === 'string' 
        ? log.created_at 
        : log.created_at.toISOString();

      return {
        id: log.id,
        type: log.type,
        content: content as Record<string, any>,
        confidenceScore: log.confidence_score,
        isInternal: log.is_internal,
        createdAt,
      };
    });
  }

  async addUserFeedback(params: {
    bountyActionId: number;
    feedback: string;
  }): Promise<{ success: boolean }> {
    await neuralAgent.handleUserFeedback(
      params.bountyActionId,
      this.portfolioId,
      params.feedback,
    );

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
    const notifications = await notificationService.getNotifications(
      this.portfolioId,
      params,
    );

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
    await notificationService.markAsRead(params.notificationId, this.portfolioId);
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
    const skills = await skillRegistryService.listSkills(params);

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
    const skill = await skillRegistryService.getSkillById(params.skillId);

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
    await portfolioService.deletePortfolio(this.portfolioId, this.userId);
    return { success: true };
  }
}
