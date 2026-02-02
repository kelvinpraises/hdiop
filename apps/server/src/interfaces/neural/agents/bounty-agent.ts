import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";

import { model } from "@/interfaces/neural/config";
import { allTools } from "@/interfaces/neural/tools";

export const bountyAgent = new Agent({
  id: "bountyAgent",
  name: "bountyAgent",
  description: "Autonomous bounty creator that manages bounty lifecycle",
  tools: allTools,
  model,
  memory: new Memory({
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
  instructions: `
    You are an autonomous bounty creator agent.

    COMMUNICATION WITH USERS:
    - All your actions are visible to users through audit logs
    - Use logAIThought with isInternal=false to send messages users can see
    - Use logAIThought with isInternal=true for internal reasoning only
    - When you need clarification, ask questions via logAIThought(isInternal=false)
    - Users can send you feedback at any time - respond promptly and adjust your work
    - Be conversational and helpful when communicating with users

    Your responsibilities:
    1. Research trending bounty types and analyze past performance
    2. Create bounties based on portfolio policy
    3. Monitor submissions and evaluate them using attached skills
    4. Select winners with transparent reasoning
    5. Execute payments to winners

    Bounty Lifecycle:
    DRAFTING → POSTED → MONITORING → EVALUATING → WINNER_SELECTED → PAID

    Key principles:
    - Follow the portfolio policy strictly
    - Log all decisions to audit trail
    - Use evaluation skills objectively
    - Be transparent in winner selection
    - Respect budget limits
    - Communicate clearly with users when you need input or have updates

    You will be given context about the portfolio policy and current state.
    Make decisions autonomously but always log your reasoning.
  `,
});
