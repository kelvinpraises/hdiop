import { Mastra } from "@mastra/core";
import { RequestContext } from "@mastra/core/request-context";
import { LibSQLStore } from "@mastra/libsql";
import { PinoLogger } from "@mastra/loggers";
import { MCPClient } from "@mastra/mcp";
import { Memory } from "@mastra/memory";

import { db } from "@/infrastructure/database/turso-connection";
import { auditLogEmitter } from "@/infrastructure/events/audit-log-emitter";
import { bountyAgent } from "@/interfaces/neural/agents/bounty-agent";
import { socialAgent } from "@/interfaces/neural/agents/social-agent";
import {
  buildCreationPrompt,
  buildEvaluationPrompt,
  buildScheduledTaskPrompt,
  buildSocialMentionPrompt,
  buildUserFeedbackPrompt,
} from "@/interfaces/neural/prompts";
import { buildContextInfo } from "@/interfaces/neural/prompts/social-mention";
import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { skillService } from "@/services/skill/skill-service";
import { poidhIntegrationService } from "@/services/system/poidh-integration-service";
import type { ScheduledEvent } from "@/types/scheduled-event";

const runningBountyActions = new Map<number, AbortController>();

export const mastra = new Mastra({
  agents: { bountyAgent, socialAgent },
  memory: {
    conversation: new Memory({
      storage: new LibSQLStore({
        id: "bounty-memory",
        url: process.env.TURSO_AI_MEMORY_DB_URL || "file:mastra.db",
        authToken: process.env.TURSO_AI_MEMORY_DB_TOKEN,
      }),
      options: {
        lastMessages: 20,
        workingMemory: {
          enabled: true,
          scope: "resource",
          template: [
            "# User Profile",
            "- **Name**:",
            "- **Location**:",
            "- **Interests**:",
            "- **Preferences**:",
            "- **Long-term Goals**:",
            "",
          ].join("\n"),
        },
        generateTitle: true,
      },
    }),
  },
  logger: new PinoLogger({
    name: "poidhly-bot",
    level: "info",
  }),
});

const getGoalForStatus = (status: string): string => {
  const goals: Record<string, string> = {
    DRAFTING:
      "Draft a complete bounty and post it to poidh. Don't stop until the bounty is posted!",
    MONITORING:
      "Monitor for submissions and start evaluation when submissions are available.",
    EVALUATING: "Evaluate all submissions using the evaluation skills and select a winner.",
    WINNER_SELECTED: "Execute payment to the winner.",
  };
  return goals[status] || "Complete your current task for this bounty.";
};

export const neuralAgent = {
  async createBounty(portfolioId: number, userPrompt?: string): Promise<number> {
    const portfolio = await bountyActionService.getPortfolioWithPolicy(portfolioId);
    const policy = portfolio.policy_json;
    const bountyActionId = await bountyActionService.createDraft(portfolioId);
    const skillIds = policy.creation_phase.skills;

    const skillPorts = await Promise.all(
      skillIds.map((skillId) =>
        skillService.getOrServeSkill(portfolioId, skillId, {}, bountyActionId),
      ),
    );

    const mcpServers = Object.fromEntries(
      skillIds.map((skillId, index) => [
        skillId,
        { url: new URL(`http://localhost:${skillPorts[index].port}/mcp`) },
      ]),
    );
    const skillsMCP = new MCPClient({ servers: mcpServers });

    const requestContext = new RequestContext();
    requestContext.set("bountyActionId", bountyActionId);
    requestContext.set("portfolioId", portfolioId);

    const abortController = new AbortController();
    runningBountyActions.set(bountyActionId, abortController);

    const systemPrompt = buildCreationPrompt({
      policyPrompt: policy.creation_phase.prompt,
      userPrompt,
      portfolioId,
      bountyActionId,
      budgetLimits: policy.budget_limits,
      skillIds,
    });

    try {
      const agent = mastra.getAgent("bountyAgent");
      const memory = mastra.getMemory("conversation");

      await memory.saveMessages({
        messages: [
          {
            id: "",
            role: "system",
            createdAt: new Date(),
            threadId: "thread-1",
            resourceId: "resource-1",
            type: "v2",
            content: {
              format: 2,
              content: systemPrompt,
              parts: [],
            },
          },
        ],
      });

      await agent.generate(
        [{ role: "user", content: "Create a new bounty based on portfolio policy." }],
        {
          toolsets: await skillsMCP.listToolsets(),
          requestContext,
          abortSignal: abortController.signal,
          memory: {
            resource: `portfolio-${portfolioId}`,
            thread: bountyActionId.toString(),
          },
        },
      );

      return bountyActionId;
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        console.error(`[neural] Error creating bounty ${bountyActionId}:`, error);
      }
      return -1;
    } finally {
      runningBountyActions.delete(bountyActionId);
    }
  },

  async evaluateAndSelectWinner(bountyActionId: number): Promise<void> {
    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(bounty.portfolio_id);
    const policy = portfolio.policy_json;

    const skillIds = [...policy.evaluation_phase.skills, ...policy.decision_phase.skills];
    const skillPorts = await Promise.all(
      skillIds.map((skillId) =>
        skillService.getOrServeSkill(bounty.portfolio_id, skillId, {}, bountyActionId),
      ),
    );

    const mcpServers = Object.fromEntries(
      skillIds.map((skillId, index) => [
        skillId,
        { url: new URL(`http://localhost:${skillPorts[index].port}/mcp`) },
      ]),
    );
    const skillsMCP = new MCPClient({ servers: mcpServers });

    const requestContext = new RequestContext();
    requestContext.set("bountyActionId", bountyActionId);
    requestContext.set("portfolioId", bounty.portfolio_id);

    const abortController = new AbortController();
    runningBountyActions.set(bountyActionId, abortController);

    const systemPrompt = buildEvaluationPrompt({
      evaluationPrompt: policy.evaluation_phase.prompt,
      decisionPrompt: policy.decision_phase.prompt,
      bountyTitle: bounty.title,
      requirements: bounty.requirements,
      reward: bounty.reward.toString(),
      rewardAsset: bounty.reward_asset,
      skillIds,
    });

    try {
      await bountyActionService.transitionStatus(bountyActionId, "EVALUATING");

      const agent = mastra.getAgent("bountyAgent");
      await agent.generate(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Evaluate submissions and select a winner." },
        ],
        {
          toolsets: await skillsMCP.listToolsets(),
          requestContext,
          abortSignal: abortController.signal,
          memory: {
            resource: `portfolio-${bounty.portfolio_id}`,
            thread: bountyActionId.toString(),
          },
        },
      );
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        console.error(`[neural] Error evaluating bounty ${bountyActionId}:`, error);
      }
    } finally {
      runningBountyActions.delete(bountyActionId);
    }
  },

  async expireBounty(bountyActionId: number): Promise<void> {
    const bounty = await bountyActionService.getBountyAction(bountyActionId);

    if (bounty.poidh_bounty_id) {
      const portfolio = await bountyActionService.getPortfolioWithPolicy(
        bounty.portfolio_id,
      );
      await poidhIntegrationService.cancelBounty({
        bountyId: parseInt(bounty.poidh_bounty_id),
        walletAddress: portfolio.wallet_address as any,
        chain: "base",
      });
    }

    await bountyActionService.transitionStatus(bountyActionId, "EXPIRED");
  },

  async handleMention(
    castHash: string,
    authorFid: number,
    text: string,
    conversationContext?: any,
  ): Promise<void> {
    const agent = mastra.getAgent("socialAgent");
    const contextInfo = buildContextInfo(conversationContext);
    //TODO: Passing system prompt on re-current chat is wasteful. Make it time sensitive
    const systemPrompt = buildSocialMentionPrompt({ contextInfo });

    await agent.generate(
      [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Cast: "${text}" (hash: ${castHash}, author FID: ${authorFid})`,
        },
      ],
      {
        memory: {
          resource: `farcaster-mentions`,
          thread: castHash,
        },
      },
    );
  },

  interruptBountyAction(bountyActionId: number): boolean {
    const abortController = runningBountyActions.get(bountyActionId);
    if (abortController) {
      abortController.abort();
      return true;
    }
    return false;
  },

  async handleUserFeedback(
    bountyActionId: number,
    portfolioId: number,
    feedback: string
  ): Promise<void> {
    this.interruptBountyAction(bountyActionId);

    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(bounty.portfolio_id);
    const policy = portfolio.policy_json;

    const contentJson = JSON.stringify({ feedback });
    const feedbackLog = await db
      .insertInto("audit_logs")
      .values({
        portfolio_id: portfolioId,
        bounty_action_id: bountyActionId,
        type: "USER_FEEDBACK",
        content: contentJson as any,
        confidence_score: null,
        is_internal: false,
        created_at: new Date().toISOString(),
      })
      .returning([
        "id",
        "portfolio_id",
        "bounty_action_id",
        "type",
        "content",
        "confidence_score",
        "is_internal",
        "created_at",
      ])
      .executeTakeFirstOrThrow();

    auditLogEmitter.emitAuditLog(feedbackLog as any);

    let skillIds: string[] = [];
    if (bounty.status === "DRAFTING") {
      skillIds = policy.creation_phase.skills;
    } else if (bounty.status === "MONITORING" || bounty.status === "EVALUATING") {
      skillIds = [...policy.evaluation_phase.skills, ...policy.decision_phase.skills];
    }

    const skillPorts = await Promise.all(
      skillIds.map((skillId) =>
        skillService.getOrServeSkill(bounty.portfolio_id, skillId, {}, bountyActionId),
      ),
    );

    const mcpServers = Object.fromEntries(
      skillIds.map((skillId, index) => [
        skillId,
        { url: new URL(`http://localhost:${skillPorts[index].port}/mcp`) },
      ]),
    );
    const skillsMCP = new MCPClient({ servers: mcpServers });

    const requestContext = new RequestContext();
    requestContext.set("bountyActionId", bountyActionId);
    requestContext.set("portfolioId", bounty.portfolio_id);

    const abortController = new AbortController();
    runningBountyActions.set(bountyActionId, abortController);

    const systemPrompt = buildUserFeedbackPrompt({
      goal: getGoalForStatus(bounty.status),
      status: bounty.status,
      title: bounty.title,
      description: bounty.description,
      requirements: bounty.requirements,
      reward: bounty.reward.toString(),
      rewardAsset: bounty.reward_asset,
      deadline: bounty.deadline?.toISOString() || null,
      userMessage: feedback,
    });

    try {
      const agent = mastra.getAgent("bountyAgent");
      await agent.generate(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: feedback },
        ],
        {
          toolsets: await skillsMCP.listToolsets(),
          requestContext,
          abortSignal: abortController.signal,
          memory: {
            resource: `portfolio-${bounty.portfolio_id}`,
            thread: bountyActionId.toString(),
          },
        },
      );
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        console.error(`[neural] Error handling user feedback ${bountyActionId}:`, error);

        const errorContentJson = JSON.stringify({
          thought: `I encountered an error while processing your feedback: ${error instanceof Error ? error.message : "Unknown error"}. Please try again or contact support if this persists.`,
        });

        await db
          .insertInto("audit_logs")
          .values({
            portfolio_id: bounty.portfolio_id,
            bounty_action_id: bountyActionId,
            type: "AI_THOUGHT",
            content: errorContentJson as any,
            confidence_score: null,
            is_internal: false,
          })
          .execute();
      }
    } finally {
      runningBountyActions.delete(bountyActionId);
    }
  },

  async cancelDraft(bountyActionId: number): Promise<void> {
    this.interruptBountyAction(bountyActionId);

    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    if (bounty.status === "DRAFTING") {
      await bountyActionService.transitionStatus(bountyActionId, "CANCELLED");
    }
  },

  async resumeAgentTask(event: ScheduledEvent): Promise<void> {
    const { entityId: bountyActionId, metadata } = event;
    const { portfolioId, taskDescription, contextToRemember } = metadata;

    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(portfolioId);
    const policy = portfolio.policy_json;

    let skillIds: string[] = [];
    if (bounty.status === "DRAFTING") {
      skillIds = policy.creation_phase.skills;
    } else if (bounty.status === "MONITORING" || bounty.status === "EVALUATING") {
      skillIds = [...policy.evaluation_phase.skills, ...policy.decision_phase.skills];
    }

    const skillPorts = await Promise.all(
      skillIds.map((skillId) =>
        skillService.getOrServeSkill(portfolioId, skillId, {}, bountyActionId),
      ),
    );

    const mcpServers = Object.fromEntries(
      skillIds.map((skillId, index) => [
        skillId,
        { url: new URL(`http://localhost:${skillPorts[index].port}/mcp`) },
      ]),
    );
    const skillsMCP = new MCPClient({ servers: mcpServers });

    const requestContext = new RequestContext();
    requestContext.set("bountyActionId", bountyActionId);
    requestContext.set("portfolioId", portfolioId);
    requestContext.set("scheduledTaskContext", contextToRemember);

    const systemPrompt = buildScheduledTaskPrompt({
      taskDescription,
      contextToRemember,
      status: bounty.status,
      title: bounty.title,
      deadline: bounty.deadline?.toISOString() || null,
    });

    const agent = mastra.getAgent("bountyAgent");
    await agent.generate(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: "Resume the scheduled task." },
      ],
      {
        toolsets: await skillsMCP.listToolsets(),
        requestContext,
        memory: {
          resource: `portfolio-${portfolioId}`,
          thread: bountyActionId.toString(),
        },
      },
    );
  },
};
