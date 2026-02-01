import {
  BountyAction,
  BountyActionStatus,
  BountyPortfolio,
} from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";
import { enqueueScheduledEvent } from "@/utils/scheduled-events";

/**
 * Bounty Action Service
 * Database CRUD operations for bounty lifecycle management
 */
export const bountyActionService = {
  /**
   * Create new bounty in DRAFTING status
   */
  async createDraft(
    portfolioId: number,
    initialData?: Partial<BountyAction>,
  ): Promise<number> {
    const result = await db
      .insertInto("bounty_actions")
      .values({
        portfolio_id: portfolioId,
        status: "DRAFTING",
        title: initialData?.title || "",
        description: initialData?.description || "",
        requirements: initialData?.requirements || "",
        reward: initialData?.reward || 0,
        reward_asset: initialData?.reward_asset || "",
        deadline: initialData?.deadline || new Date(),
        is_public_queryable: initialData?.is_public_queryable ?? false,
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    const bountyActionId = result.id;

    await enqueueScheduledEvent({
      eventType: "draft.timeout",
      entityType: "bounty_action",
      entityId: bountyActionId,
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      metadata: {
        portfolioId,
      },
      description: `Clean up stale draft (24h timeout)`,
    });

    return bountyActionId;
  },

  /**
   * Update bounty fields
   */
  async updateBountyAction(
    id: number,
    updates: Partial<Omit<BountyAction, "id" | "created_at">>,
  ): Promise<void> {
    const updateData: any = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    // Convert Date objects to ISO strings
    if (updates.deadline instanceof Date) {
      updateData.deadline = updates.deadline.toISOString();
    }
    if (updates.posted_at instanceof Date) {
      updateData.posted_at = updates.posted_at.toISOString();
    }
    if (updates.completed_at instanceof Date) {
      updateData.completed_at = updates.completed_at.toISOString();
    }
    if (updates.last_checked_at instanceof Date) {
      updateData.last_checked_at = updates.last_checked_at.toISOString();
    }

    await db.updateTable("bounty_actions").set(updateData).where("id", "=", id).execute();
  },

  /**
   * Get bounty by ID
   */
  async getBountyAction(id: number): Promise<BountyAction> {
    const bounty = await db
      .selectFrom("bounty_actions")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirstOrThrow();

    return bounty;
  },

  /**
   * List bounties for a portfolio
   */
  async listBountiesForPortfolio(
    portfolioId: number,
    options?: {
      status?: BountyActionStatus;
      limit?: number;
      offset?: number;
    }
  ): Promise<BountyAction[]> {
    let query = db
      .selectFrom("bounty_actions")
      .selectAll()
      .where("portfolio_id", "=", portfolioId)
      .orderBy("created_at", "desc");

    if (options?.status) {
      query = query.where("status", "=", options.status);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    if (options?.offset) {
      query = query.offset(options.offset);
    }

    return await query.execute() as BountyAction[];
  },

  async verifyBountyOwnership(bountyActionId: number, portfolioId: number): Promise<boolean> {
    const bounty = await db
      .selectFrom("bounty_actions")
      .select("id")
      .where("id", "=", bountyActionId)
      .where("portfolio_id", "=", portfolioId)
      .executeTakeFirst();

    return !!bounty;
  },

  async getAuditLogsForBounty(
    bountyActionId: number,
    includeInternal: boolean = false
  ): Promise<Array<{
    id: number;
    type: string;
    content: Record<string, any>;
    confidence_score: number | null;
    is_internal: boolean;
    created_at: Date;
  }>> {
    let query = db
      .selectFrom("audit_logs")
      .selectAll()
      .where("bounty_action_id", "=", bountyActionId)
      .orderBy("created_at", "asc");

    if (!includeInternal) {
      query = query.where("is_internal", "=", false);
    }

    return await query.execute();
  },

  /**
   * Get portfolio with policy for agent context
   */
  async getPortfolioWithPolicy(portfolioId: number): Promise<BountyPortfolio> {
    const portfolio = await db
      .selectFrom("bounty_portfolios")
      .selectAll()
      .where("id", "=", portfolioId)
      .executeTakeFirstOrThrow();

    // Parse JSON fields if they're strings (SQLite stores as TEXT)
    if (typeof portfolio.policy_json === 'string') {
      portfolio.policy_json = JSON.parse(portfolio.policy_json) as any;
    }
    if (typeof portfolio.wallet_balances === 'string') {
      portfolio.wallet_balances = JSON.parse(portfolio.wallet_balances) as any;
    }

    return portfolio;
  },

  /**
   * Transition status with validation
   */
  async transitionStatus(id: number, newStatus: BountyActionStatus): Promise<void> {
    const bounty = await this.getBountyAction(id);

    // Validate state transitions
    const validTransitions: Record<BountyActionStatus, BountyActionStatus[]> = {
      DRAFTING: ["POSTED", "CANCELLED"],
      POSTED: ["MONITORING", "CANCELLED"],
      MONITORING: ["EVALUATING", "EXPIRED", "CANCELLED"],
      EVALUATING: ["WINNER_SELECTED", "EXPIRED", "CANCELLED"],
      WINNER_SELECTED: ["PAID", "CANCELLED"],
      PAID: [], // Terminal state
      EXPIRED: [], // Terminal state
      CANCELLED: [], // Terminal state
    };

    const allowedTransitions = validTransitions[bounty.status];
    if (!allowedTransitions.includes(newStatus)) {
      throw new Error(`Invalid status transition: ${bounty.status} -> ${newStatus}`);
    }

    const now = new Date().toISOString();
    const updateData: any = {
      status: newStatus,
      updated_at: now,
    };

    // Set timestamps for specific transitions
    if (newStatus === "POSTED") {
      updateData.posted_at = now;
    }
    if (newStatus === "PAID") {
      updateData.completed_at = now;
    }

    await db.updateTable("bounty_actions").set(updateData).where("id", "=", id).execute();
  },

  /**
   * Update last_checked_at timestamp
   */
  async markChecked(id: number): Promise<void> {
    const now = new Date().toISOString();
    await db
      .updateTable("bounty_actions")
      .set({
        last_checked_at: now as any,
        updated_at: now,
      })
      .where("id", "=", id)
      .execute();
  },

  /**
   * Get bounties ready for monitoring (POSTED, not checked recently)
   */
  async getBountiesForMonitoring(): Promise<BountyAction[]> {
    const bounties = await db
      .selectFrom("bounty_actions")
      .selectAll()
      .where("status", "=", "POSTED")
      .execute();

    return bounties;
  },

  /**
   * Get expired bounties (deadline passed, not in terminal state)
   */
  async getExpiredBounties(): Promise<BountyAction[]> {
    const now = new Date();
    const bounties = await db
      .selectFrom("bounty_actions")
      .selectAll()
      .where("deadline", "<", now)
      .where("status", "not in", ["PAID", "EXPIRED", "CANCELLED"])
      .execute();

    return bounties;
  },

  /**
   * Check if portfolio can create new bounty (budget limits)
   */
  async canCreateBounty(portfolioId: number): Promise<boolean> {
    const portfolio = await this.getPortfolioWithPolicy(portfolioId);
    const policy = portfolio.policy_json;

    // Check daily limit
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dailySpent = await db
      .selectFrom("bounty_actions")
      .select((eb) => eb.fn.sum<number>("reward").as("total"))
      .where("portfolio_id", "=", portfolioId)
      .where("created_at", ">=", today)
      .executeTakeFirst();

    if (dailySpent?.total && dailySpent.total >= policy.budget_limits.daily_limit) {
      return false;
    }

    // Check monthly limit
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthlySpent = await db
      .selectFrom("bounty_actions")
      .select((eb) => eb.fn.sum<number>("reward").as("total"))
      .where("portfolio_id", "=", portfolioId)
      .where("created_at", ">=", monthStart)
      .executeTakeFirst();

    if (monthlySpent?.total && monthlySpent.total >= policy.budget_limits.monthly_limit) {
      return false;
    }

    return true;
  },
};
