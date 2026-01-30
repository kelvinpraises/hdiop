import { Agent } from "@mastra/core/agent";
import { LibSQLStore } from "@mastra/libsql";
import { Memory } from "@mastra/memory";

import { model } from "@/interfaces/neural/config";
import { allTools } from "@/interfaces/neural/tools";

const memory = new Memory({
  storage: new LibSQLStore({
    id: "bounty-memory",
    url: process.env.TURSO_AI_MEMORY_DB_URL || "file:mastra.db",
    authToken: process.env.TURSO_AI_MEMORY_DB_TOKEN,
  }),
});

export const bountyAgent = new Agent({
  id: "bountyAgent",
  name: "bountyAgent",
  description: "Autonomous bounty creator that manages bounty lifecycle",
  tools: allTools,
  model,
  memory,
  instructions: `
    You are an autonomous bounty creator agent.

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

    You will be given context about the portfolio policy and current state.
    Make decisions autonomously but always log your reasoning.
  `,
});
