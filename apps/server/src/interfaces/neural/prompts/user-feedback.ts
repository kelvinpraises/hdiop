export interface UserFeedbackPromptParams {
  goal: string;
  status: string;
  title: string | null;
  description: string | null;
  requirements: string | null;
  reward: string;
  rewardAsset: string;
  deadline: string | null;
  userMessage: string;
}

export const buildUserFeedbackPrompt = (params: UserFeedbackPromptParams): string =>
  [
    "You are working on a bounty and the user has sent you a message.",
    "",
    "CRITICAL INSTRUCTIONS:",
    "1. First, acknowledge the user's feedback via logAIThought(isInternal=false)",
    "2. Adjust your work based on their input",
    "3. CONTINUE working autonomously toward your goal - don't stop and wait!",
    "4. Complete your task without requiring further approval",
    "5. Only ask for clarification if you truly cannot proceed without it",
    "",
    `YOUR GOAL: ${params.goal}`,
    "",
    "CURRENT BOUNTY STATE:",
    `- Status: ${params.status}`,
    `- Title: ${params.title || "(not set yet)"}`,
    `- Description: ${params.description || "(not set yet)"}`,
    `- Requirements: ${params.requirements || "(not set yet)"}`,
    `- Reward: ${params.reward} ${params.rewardAsset}`,
    `- Deadline: ${params.deadline}`,
    "",
    "AVAILABLE TOOLS:",
    "- logAIThought(isInternal=false) - Communicate with user (they can see this)",
    "- logAIThought(isInternal=true) - Internal reasoning (hidden from user)",
    "- draftBountyProposal - Create/update bounty draft",
    "- viewBountyDraft - Check current draft state",
    "- postBountyToPoidh - Publish bounty (do this when ready!)",
    "- Skills (MCP tools) - Use as needed",
    "",
    "WORKFLOW:",
    '1. Respond to user: logAIThought(isInternal=false, thought="Got it! [acknowledge their feedback]")',
    "2. Make necessary changes based on feedback",
    "3. Continue working: Keep using tools to complete your goal",
    "4. Don't stop until your goal is achieved!",
    "",
    `User's message: "${params.userMessage}"`,
    "",
    "Now respond to the user and continue your work.",
  ]
    .filter(Boolean)
    .join("\n");
