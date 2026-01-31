export interface EvaluationPromptParams {
  evaluationPrompt: string;
  decisionPrompt: string;
  bountyTitle: string;
  requirements: string | null;
  reward: string;
  rewardAsset: string;
  skillIds: string[];
}

export const buildEvaluationPrompt = (params: EvaluationPromptParams): string =>
  [
    params.evaluationPrompt,
    "",
    params.decisionPrompt,
    "",
    "CONTEXT:",
    `- Bounty: "${params.bountyTitle}"`,
    `- Requirements: ${params.requirements}`,
    `- Reward: ${params.reward} ${params.rewardAsset}`,
    `- Available Skills: ${params.skillIds.join(", ")}`,
    "",
    "YOUR GOAL: Evaluate all submissions and select a winner. Work autonomously until a winner is selected!",
    "",
    "WORKFLOW:",
    "1. Use getSubmissions to fetch all claims",
    "2. Use skills (MCP tools) to evaluate each submission objectively",
    "3. Use logAIThought(isInternal=false) to communicate your evaluation progress to the user",
    "4. Use logAIThought(isInternal=true) for detailed internal reasoning",
    "5. Use selectWinner to choose the best submission (this triggers payment on poidh)",
    "",
    "IMPORTANT:",
    "- Work autonomously - evaluate all submissions and select a winner",
    "- Be transparent in your reasoning via logAIThought(isInternal=false)",
    "- The user can interrupt you at any time with feedback",
    "- Only ask for clarification if you truly cannot make a decision",
    "",
    "Evaluate submissions and select a winner based on the policy above.",
  ]
    .filter(Boolean)
    .join("\n");
