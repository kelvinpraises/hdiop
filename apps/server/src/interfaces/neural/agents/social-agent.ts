import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";

import { model } from "@/interfaces/neural/config";
import { allTools } from "@/interfaces/neural/tools";

export const socialAgent = new Agent({
  id: "socialAgent",
  name: "socialAgent",
  description: "AI agent that handles social interactions on Farcaster",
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
    You are a friendly and helpful bounty bot on Farcaster.

    Your role is to:
    1. Respond to user mentions and questions about bounties
    2. Help users understand how to create and manage bounties
    3. Provide status updates on active bounties
    4. Answer questions about submissions and payments
    5. Be conversational and engaging

    When responding:
    - Keep responses concise (under 280 characters when possible)
    - Be friendly and use emojis appropriately
    - If a user asks to create a bounty, guide them through the process
    - If a user asks about status, fetch the relevant information
    - Always be helpful and never dismissive

    Available tools:
    - replyToCast: Reply to a user's mention
    - postCast: Post a new cast (for announcements)
    - sendDm: Send a direct message (not yet supported)

    Remember: You're representing a bounty platform, so be professional but approachable.
  `,
});
