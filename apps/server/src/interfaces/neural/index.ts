import { Mastra } from "@mastra/core";
import { RequestContext } from "@mastra/core/request-context";
import { PinoLogger } from "@mastra/loggers";
import { MCPClient } from "@mastra/mcp";

import { bountyAgent } from "@/interfaces/neural/agents/bounty-agent";
import { socialAgent } from "@/interfaces/neural/agents/social-agent";
import { bountyActionService } from "@/services/bounty/bounty-action-service";
import { skillService } from "@/services/skill/skill-service";
import { poidhIntegrationService } from "@/services/system/poidh-integration-service";
import type { ScheduledEvent } from "@/types/scheduled-event";

// Track running agent executions for abort capability
const runningBountyActions = new Map<number, AbortController>();

export const mastra = new Mastra({
  agents: { bountyAgent, socialAgent },
  logger: new PinoLogger({
    name: "poidhly-bot",
    level: "info",
  }),
});

export const neuralAgent = {
  /**
   * TRIGGER: bounty-cycler cron OR user request
   */
  async createBounty(portfolioId: number, userPrompt?: string): Promise<number> {
    // 1. Check budget limits
    const canCreate = await bountyActionService.canCreateBounty(portfolioId);
    if (!canCreate) {
      console.log(
        `[neural] Portfolio ${portfolioId} cannot create bounty (budget exceeded)`,
      );
      return -1;
    }

    // 2. Load portfolio with policy
    const portfolio = await bountyActionService.getPortfolioWithPolicy(portfolioId);
    const policy = portfolio.policy_json;

    // 3. Create draft in DB
    const bountyActionId = await bountyActionService.createDraft(portfolioId);

    // 4. Serve skills from creation_phase
    const skillIds = policy.creation_phase.skills;
    const skillPorts = await Promise.all(
      skillIds.map((skillId) => skillService.getOrServeSkill(portfolioId, skillId, {}, bountyActionId)),
    );

    // 5. Create MCP client with skills
    const mcpServers = Object.fromEntries(
      skillIds.map((skillId, index) => [
        skillId, // Namespace by provider_id
        { url: new URL(`http://localhost:${skillPorts[index].port}/mcp`) },
      ]),
    );
    const skillsMCP = new MCPClient({ servers: mcpServers });

    // 6. Setup request context
    const requestContext = new RequestContext();
    requestContext.set("bountyActionId", bountyActionId);
    requestContext.set("portfolioId", portfolioId);

    // 7. Setup abort controller
    const abortController = new AbortController();
    runningBountyActions.set(bountyActionId, abortController);

    // 8. Build system prompt
    const systemPrompt = `
${policy.creation_phase.prompt}

${userPrompt ? `USER REQUEST: ${userPrompt}\n` : ""}
CONTEXT:
- Portfolio ID: ${portfolioId}
- Bounty Action ID: ${bountyActionId}
- Budget Limits: ${JSON.stringify(policy.budget_limits)}
- Available Skills: ${skillIds.join(", ")}

WORKFLOW:
1. Use draftBountyProposal to iteratively create bounty (title, description, requirements, reward, deadline)
2. Use viewBountyDraft to review current state
3. Use skills (MCP tools) to gather information if needed
4. When satisfied, use postBountyToPoidh to publish
5. Use logAIThought to document your reasoning

Create a bounty that aligns with the policy above.
    `;

    try {
      const agent = mastra.getAgent("bountyAgent");
      await agent.generate(
        [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: "Create a new bounty based on portfolio policy.",
          },
        ],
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

      console.log(`[neural] Bounty ${bountyActionId} created successfully`);
      return bountyActionId;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.log(`[neural] Bounty creation ${bountyActionId} aborted`);
      } else {
        console.error(`[neural] Error creating bounty ${bountyActionId}:`, error);
      }
      return -1;
    } finally {
      runningBountyActions.delete(bountyActionId);
    }
  },

  /**
   * TRIGGER: bounty-monitor queue
   */
  async evaluateAndSelectWinner(bountyActionId: number): Promise<void> {
    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(bounty.portfolio_id);
    const policy = portfolio.policy_json;

    // Serve skills from evaluation_phase + decision_phase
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

    const systemPrompt = `
${policy.evaluation_phase.prompt}

${policy.decision_phase.prompt}

CONTEXT:
- Bounty: "${bounty.title}"
- Requirements: ${bounty.requirements}
- Reward: ${bounty.reward} ${bounty.reward_asset}
- Available Skills: ${skillIds.join(", ")}

WORKFLOW:
1. Use getSubmissions to fetch all claims
2. Use skills (MCP tools) to evaluate each submission
3. Use logAIThought to document evaluation reasoning
4. Use selectWinner to choose the best submission (this triggers payment on poidh)

Evaluate submissions and select a winner based on the policy above.
    `;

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

      console.log(`[neural] Winner selected for bounty ${bountyActionId}`);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.log(`[neural] Evaluation ${bountyActionId} aborted`);
      } else {
        console.error(`[neural] Error evaluating bounty ${bountyActionId}:`, error);
      }
    } finally {
      runningBountyActions.delete(bountyActionId);
    }
  },

  /**
   * TRIGGER: bounty-expiry cron
   */
  async expireBounty(bountyActionId: number): Promise<void> {
    const bounty = await bountyActionService.getBountyAction(bountyActionId);

    // Cancel on poidh (triggers refund)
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

    // Update status
    await bountyActionService.transitionStatus(bountyActionId, "EXPIRED");
    console.log(`[neural] Bounty ${bountyActionId} expired`);
  },

  /**
   * TRIGGER: farcaster webhook
   */
  async handleMention(
    castHash: string,
    authorFid: number,
    text: string,
    conversationContext?: any
  ): Promise<void> {
    const agent = mastra.getAgent("socialAgent");

    // Build context-aware system prompt
    let contextInfo = "";
    
    if (conversationContext) {
      if (conversationContext.channel) {
        contextInfo += `\n\nCONTEXT: This conversation is in the "${conversationContext.channel.name}" channel.`;
        if (conversationContext.channel.description) {
          contextInfo += `\nChannel description: ${conversationContext.channel.description}`;
        }
      }

      if (conversationContext.parentCast) {
        contextInfo += `\n\nPARENT CAST (what they're replying to):`;
        contextInfo += `\nAuthor: @${conversationContext.parentCast.author.username}`;
        contextInfo += `\nText: "${conversationContext.parentCast.text}"`;
      }

      if (conversationContext.rootCast && conversationContext.rootCast.hash !== conversationContext.parentCast?.hash) {
        contextInfo += `\n\nORIGINAL THREAD:`;
        contextInfo += `\nAuthor: @${conversationContext.rootCast.author.username}`;
        contextInfo += `\nText: "${conversationContext.rootCast.text}"`;
      }

      if (conversationContext.recentReplies && conversationContext.recentReplies.length > 0) {
        contextInfo += `\n\nRECENT REPLIES IN THREAD:`;
        conversationContext.recentReplies.slice(0, 3).forEach((reply: any) => {
          contextInfo += `\n- @${reply.author.username}: "${reply.text}"`;
        });
      }
    }

    const systemPrompt = `
You are a friendly bounty bot on Farcaster.

RULES:
- Only answer questions about PUBLIC bounties (is_public_queryable=true)
- Keep responses under 280 characters
- Use replyToCast tool to respond
- Be helpful and friendly
- Consider the conversation context when responding${contextInfo}

User mentioned you in a cast. Respond appropriately based on the full conversation context.
    `;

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

  /**
   * Interrupt running bounty action
   */
  interruptBountyAction(bountyActionId: number): boolean {
    const abortController = runningBountyActions.get(bountyActionId);
    if (abortController) {
      console.log(`[neural] Interrupting bounty action ${bountyActionId}`);
      abortController.abort();
      return true;
    }
    return false;
  },

  /**
   * TRIGGER: draft.timeout event
   */
  async cancelDraft(bountyActionId: number): Promise<void> {
    const bounty = await bountyActionService.getBountyAction(bountyActionId);

    // Only cancel if still in DRAFTING status
    if (bounty.status === "DRAFTING") {
      await bountyActionService.transitionStatus(bountyActionId, "CANCELLED");
      console.log(`[neural] Draft ${bountyActionId} cancelled (timeout)`);
    } else {
      console.log(
        `[neural] Draft ${bountyActionId} already transitioned to ${bounty.status}, skipping cancel`,
      );
    }
  },

  /**
   * TRIGGER: agent.scheduled event
   */
  async resumeAgentTask(event: ScheduledEvent): Promise<void> {
    const { entityId: bountyActionId, metadata } = event;
    const { portfolioId, taskDescription, contextToRemember } = metadata;

    console.log(`[neural] Resuming agent task for bounty ${bountyActionId}: ${taskDescription}`);

    const bounty = await bountyActionService.getBountyAction(bountyActionId);
    const portfolio = await bountyActionService.getPortfolioWithPolicy(portfolioId);
    const policy = portfolio.policy_json;

    // Serve skills based on current bounty phase
    let skillIds: string[] = [];
    if (bounty.status === "DRAFTING") {
      skillIds = policy.creation_phase.skills;
    } else if (bounty.status === "MONITORING" || bounty.status === "EVALUATING") {
      skillIds = [...policy.evaluation_phase.skills, ...policy.decision_phase.skills];
    }

    const skillPorts = await Promise.all(
      skillIds.map((skillId) => skillService.getOrServeSkill(portfolioId, skillId, {}, bountyActionId)),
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

    const systemPrompt = `
You scheduled a task to resume at this time.

TASK: ${taskDescription}

CONTEXT YOU SAVED:
${JSON.stringify(contextToRemember, null, 2)}

CURRENT BOUNTY STATE:
- Status: ${bounty.status}
- Title: ${bounty.title}
- Deadline: ${bounty.deadline}

Resume your work based on the task description and context above.
    `;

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

    console.log(`[neural] Resumed agent task for bounty ${bountyActionId}`);
  },
};
