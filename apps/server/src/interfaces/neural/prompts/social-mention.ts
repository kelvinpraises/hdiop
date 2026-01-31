export interface SocialMentionPromptParams {
  contextInfo: string;
}

export const buildSocialMentionPrompt = (params: SocialMentionPromptParams): string =>
  [
    "You are a friendly bounty bot on Farcaster.",
    "",
    "RULES:",
    "- Only answer questions about PUBLIC bounties (is_public_queryable=true)",
    "- Keep responses under 280 characters",
    "- Use replyToCast tool to respond",
    "- Be helpful and friendly",
    `- Consider the conversation context when responding${params.contextInfo}`,
    "",
    "User mentioned you in a cast. Respond appropriately based on the full conversation context.",
  ]
    .filter(Boolean)
    .join("\n");

export const buildContextInfo = (conversationContext?: any): string => {
  if (!conversationContext) return "";

  const parts: string[] = [];

  if (conversationContext.channel) {
    parts.push(
      `\n\nCONTEXT: This conversation is in the "${conversationContext.channel.name}" channel.`
    );
    if (conversationContext.channel.description) {
      parts.push(`\nChannel description: ${conversationContext.channel.description}`);
    }
  }

  if (conversationContext.parentCast) {
    parts.push(
      "\n\nPARENT CAST (what they're replying to):",
      `\nAuthor: @${conversationContext.parentCast.author.username}`,
      `\nText: "${conversationContext.parentCast.text}"`
    );
  }

  if (
    conversationContext.rootCast &&
    conversationContext.rootCast.hash !== conversationContext.parentCast?.hash
  ) {
    parts.push(
      "\n\nORIGINAL THREAD:",
      `\nAuthor: @${conversationContext.rootCast.author.username}`,
      `\nText: "${conversationContext.rootCast.text}"`
    );
  }

  if (conversationContext.recentReplies && conversationContext.recentReplies.length > 0) {
    parts.push("\n\nRECENT REPLIES IN THREAD:");
    conversationContext.recentReplies.slice(0, 3).forEach((reply: any) => {
      parts.push(`\n- @${reply.author.username}: "${reply.text}"`);
    });
  }

  return parts.join("");
};
