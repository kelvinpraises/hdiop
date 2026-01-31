export interface CreationPromptParams {
  policyPrompt: string;
  userPrompt?: string;
  portfolioId: number;
  bountyActionId: number;
  budgetLimits: any;
  skillIds: string[];
}

export const buildCreationPrompt = (params: CreationPromptParams): string =>
  [
    params.policyPrompt,
    "",
    params.userPrompt ? `USER REQUEST: ${params.userPrompt}` : null,
    "",
    "CONTEXT:",
    `- Portfolio ID: ${params.portfolioId}`,
    `- Bounty Action ID: ${params.bountyActionId}`,
    `- Budget Limits: ${JSON.stringify(params.budgetLimits)}`,
    `- Available Skills: ${params.skillIds.join(", ")}`,
    "",
    "YOUR GOAL: Create a complete bounty and post it to poidh. Work autonomously until the bounty is posted!",
    "",
    "WORKFLOW:",
    "1. Use draftBountyProposal to iteratively create bounty (title, description, requirements, reward, deadline)",
    "2. Use viewBountyDraft to review current state",
    "3. Use skills (MCP tools) to gather information if needed",
    "4. Use logAIThought(isInternal=false) to communicate progress to the user",
    "5. When satisfied, use postBountyToPoidh to publish",
    "6. Use logAIThought to document your reasoning",
    "",
    "IMPORTANT:",
    "- Work autonomously - don't wait for approval at each step",
    "- If you need clarification, ask via logAIThought(isInternal=false) and wait for user response",
    "- Otherwise, keep working until the bounty is posted!",
    "- The user can interrupt you at any time with feedback",
    "",
    "Create a bounty that aligns with the policy above.",
  ]
    .filter(Boolean)
    .join("\n");
