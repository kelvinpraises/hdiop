import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";
import { BountyActionStatus } from "@/infrastructure/database/schema";
import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { neuralAgent } from "@/interfaces/neural";

/**
 * Bounty RPC Target (External)
 * Handles bounty operations for client
 */
export class BountyTarget extends RpcTarget {
  async listBounties(params: {
    portfolioId: number;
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
      .where("portfolio_id", "=", params.portfolioId)
      .orderBy("created_at", "desc");

    if (params.status) {
      query = query.where("status", "=", params.status);
    }

    if (params.limit) {
      query = query.limit(params.limit);
    }

    if (params.offset) {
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
    await bountyActionService.transitionStatus(params.bountyActionId, "CANCELLED");

    return { success: true };
  }

  async interruptBounty(params: {
    bountyActionId: number;
    instruction: string;
  }): Promise<{ success: boolean }> {
    const bounty = await bountyActionService.getBountyAction(params.bountyActionId);

    await neuralAgent.interruptBountyAction({
      bountyActionId: params.bountyActionId,
      portfolioId: bounty.portfolio_id,
      instruction: params.instruction,
    });

    return { success: true };
  }
}
