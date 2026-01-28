import { Configuration, NeynarAPIClient, isApiErrorResponse } from "@neynar/nodejs-sdk";

export interface Cast {
  hash: string;
  author: {
    fid: number;
    username: string;
    display_name: string;
    pfp_url: string;
  };
  text: string;
  timestamp: string;
  parent_hash?: string | null;
  parent_url?: string | null;
  root_parent_url?: string | null;
  thread_hash?: string | null;
  embeds?: Array<{
    url?: string;
    cast_id?: {
      fid: number;
      hash: string;
    };
  }>;
  reactions?: {
    likes_count: number;
    recasts_count: number;
  };
  replies?: {
    count: number;
  };
  channel?: {
    id: string;
    name?: string;
    image_url?: string;
  } | null;
}

export interface User {
  fid: number;
  username: string;
  display_name: string;
  pfp_url: string;
  profile: {
    bio: {
      text: string;
    };
  };
  follower_count: number;
  following_count: number;
  verifications: string[];
}

export interface ConversationContext {
  parentCast?: Cast;
  rootCast?: Cast;
  channel?: {
    id: string;
    name: string;
    description?: string;
    image_url?: string;
  };
  recentReplies?: Cast[];
}

function createNeynarClient(): NeynarAPIClient {
  const apiKey = process.env.NEYNAR_API_KEY;

  if (!apiKey) {
    throw new Error("NEYNAR_API_KEY not found in environment variables");
  }

  const config = new Configuration({ apiKey });
  return new NeynarAPIClient(config);
}

const client = createNeynarClient();

export const farcasterService = {
  /**
   * Publish a cast (post)
   */
  async publishCast(text: string, parentHash?: string): Promise<{ hash: string }> {
    const signerUuid = process.env.FARCASTER_SIGNER_UUID;

    if (!signerUuid) {
      throw new Error("FARCASTER_SIGNER_UUID not found in environment variables");
    }

    try {
      const result = await client.publishCast({
        signerUuid,
        text,
        parent: parentHash,
      });

      return {
        hash: result.cast.hash,
      };
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(`Failed to publish cast: ${JSON.stringify(error.response.data)}`);
      }
      throw new Error(`Failed to publish cast: ${error}`);
    }
  },

  /**
   * Send a direct cast (DM) - Placeholder
   * Note: Neynar SDK may not support DMs yet, this is a placeholder
   */
  async sendDirectCast(recipientFid: number, text: string): Promise<void> {
    // TODO: Implement when Neynar SDK supports direct casts
    console.warn(
      `sendDirectCast not yet implemented. Would send to FID ${recipientFid}: ${text}`,
    );
    throw new Error("Direct casts not yet supported by Neynar SDK");
  },

  /**
   * Get user feed
   */
  async getFeed(fid: number, limit: number = 25): Promise<Cast[]> {
    try {
      const result = await client.fetchFeed({
        feedType: "filter",
        filterType: "fids",
        fids: [fid],
        limit,
      });

      return result.casts.map((cast: any) => ({
        hash: cast.hash,
        author: {
          fid: cast.author.fid,
          username: cast.author.username,
          display_name: cast.author.display_name || cast.author.username,
          pfp_url: cast.author.pfp_url || "",
        },
        text: cast.text,
        timestamp: cast.timestamp,
        parent_hash: cast.parent_hash,
        parent_url: cast.parent_url,
        root_parent_url: cast.root_parent_url,
        thread_hash: cast.thread_hash,
        embeds: cast.embeds,
        reactions: cast.reactions,
        replies: cast.replies,
        channel: cast.channel
          ? {
              id: cast.channel.id,
              name: cast.channel.name || cast.channel.id,
              image_url: cast.channel.image_url,
            }
          : null,
      }));
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(
          `Failed to fetch feed for FID ${fid}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to fetch feed for FID ${fid}: ${error}`);
    }
  },

  /**
   * Get cast by hash
   */
  async getCast(hash: string): Promise<Cast> {
    try {
      const result = await client.lookupCastByHashOrUrl({
        identifier: hash,
        type: "hash",
      });

      return {
        hash: result.cast.hash,
        author: {
          fid: result.cast.author.fid,
          username: result.cast.author.username,
          display_name: result.cast.author.display_name || result.cast.author.username,
          pfp_url: result.cast.author.pfp_url || "",
        },
        text: result.cast.text,
        timestamp: result.cast.timestamp,
        parent_hash: result.cast.parent_hash,
        parent_url: result.cast.parent_url,
        root_parent_url: result.cast.root_parent_url,
        thread_hash: result.cast.thread_hash,
        embeds: result.cast.embeds,
        reactions: result.cast.reactions,
        replies: result.cast.replies,
        channel: result.cast.channel
          ? {
              id: result.cast.channel.id,
              name: result.cast.channel.name,
              image_url: result.cast.channel.image_url,
            }
          : null,
      };
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(
          `Failed to fetch cast ${hash}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to fetch cast ${hash}: ${error}`);
    }
  },

  /**
   * Get user by FID
   */
  async getUser(fid: number): Promise<User> {
    try {
      const result = await client.fetchBulkUsers({ fids: [fid] });

      if (!result.users || result.users.length === 0) {
        throw new Error(`User with FID ${fid} not found`);
      }

      const user = result.users[0];

      return {
        fid: user.fid,
        username: user.username,
        display_name: user.display_name || user.username,
        pfp_url: user.pfp_url || "",
        profile: user.profile,
        follower_count: user.follower_count,
        following_count: user.following_count,
        verifications: user.verifications,
      };
    } catch (error) {
      throw new Error(`Failed to fetch user ${fid}: ${error}`);
    }
  },

  /**
   * Get conversation context for a cast
   * This fetches the parent cast, root cast, and channel info if available
   */
  async getConversationContext(castHash: string): Promise<ConversationContext> {
    try {
      const cast = await this.getCast(castHash);
      const context: ConversationContext = {};

      // Get parent cast if it exists
      if (cast.parent_hash) {
        try {
          context.parentCast = await this.getCast(cast.parent_hash);
        } catch (error) {
          console.warn(`Failed to fetch parent cast ${cast.parent_hash}:`, error);
        }
      }

      // Get root cast if different from parent
      if (
        cast.thread_hash &&
        cast.thread_hash !== castHash &&
        cast.thread_hash !== cast.parent_hash
      ) {
        try {
          context.rootCast = await this.getCast(cast.thread_hash);
        } catch (error) {
          console.warn(`Failed to fetch root cast ${cast.thread_hash}:`, error);
        }
      }

      // Get channel info if cast is in a channel
      if (cast.channel) {
        context.channel = {
          id: cast.channel.id,
          name: cast.channel.name || cast.channel.id,
          image_url: cast.channel.image_url,
        };
      } else if (cast.parent_url) {
        // Try to extract channel from parent_url
        const channelMatch = cast.parent_url.match(
          /https:\/\/warpcast\.com\/~\/channel\/([^\/]+)/,
        );
        if (channelMatch) {
          try {
            const channelResult = await client.lookupChannel({ id: channelMatch[1] });
            context.channel = {
              id: channelResult.channel.id,
              name: channelResult.channel.name || channelMatch[1],
              description: channelResult.channel.description,
              image_url: channelResult.channel.image_url,
            };
          } catch (error) {
            console.warn(`Failed to fetch channel ${channelMatch[1]}:`, error);
          }
        }
      }

      // Get recent replies in the thread for additional context
      if (cast.thread_hash) {
        try {
          const feedResult = await client.fetchFeed({
            feedType: "filter",
            filterType: "parent_url",
            parentUrl: `https://warpcast.com/~/conversations/${cast.thread_hash}`,
            limit: 5,
          });

          context.recentReplies = feedResult.casts.map((c: any) => ({
            hash: c.hash,
            author: {
              fid: c.author.fid,
              username: c.author.username,
              display_name: c.author.display_name || c.author.username,
              pfp_url: c.author.pfp_url || "",
            },
            text: c.text,
            timestamp: c.timestamp,
            parent_hash: c.parent_hash,
            parent_url: c.parent_url,
            root_parent_url: c.root_parent_url,
            thread_hash: c.thread_hash,
            embeds: c.embeds,
            reactions: c.reactions,
            replies: c.replies,
            channel: c.channel
              ? {
                  id: c.channel.id,
                  name: c.channel.name,
                  image_url: c.channel.image_url,
                }
              : null,
          }));
        } catch (error) {
          console.warn(
            `Failed to fetch recent replies for thread ${cast.thread_hash}:`,
            error,
          );
        }
      }

      return context;
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(
          `Failed to get conversation context for ${castHash}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to get conversation context for ${castHash}: ${error}`);
    }
  },

  /**
   * Get feed by parent URL (e.g., channel feed)
   */
  async getFeedByParentUrl(parentUrl: string, limit: number = 25): Promise<Cast[]> {
    try {
      const result = await client.fetchFeed({
        feedType: "filter",
        filterType: "parent_url",
        parentUrl,
        limit,
      });

      return result.casts.map((cast: any) => ({
        hash: cast.hash,
        author: {
          fid: cast.author.fid,
          username: cast.author.username,
          display_name: cast.author.display_name || cast.author.username,
          pfp_url: cast.author.pfp_url || "",
        },
        text: cast.text,
        timestamp: cast.timestamp,
        parent_hash: cast.parent_hash,
        parent_url: cast.parent_url,
        root_parent_url: cast.root_parent_url,
        thread_hash: cast.thread_hash,
        embeds: cast.embeds,
        reactions: cast.reactions,
        replies: cast.replies,
        channel: cast.channel
          ? {
              id: cast.channel.id,
              name: cast.channel.name,
              image_url: cast.channel.image_url,
            }
          : null,
      }));
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(
          `Failed to fetch feed for parent URL ${parentUrl}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to fetch feed for parent URL ${parentUrl}: ${error}`);
    }
  },

  /**
   * Get feed by channel ID
   */
  async getFeedByChannel(channelId: string, limit: number = 25): Promise<Cast[]> {
    try {
      const result = await client.fetchFeed({
        feedType: "filter",
        filterType: "channel_id",
        channelId,
        limit,
      });

      return result.casts.map((cast: any) => ({
        hash: cast.hash,
        author: {
          fid: cast.author.fid,
          username: cast.author.username,
          display_name: cast.author.display_name || cast.author.username,
          pfp_url: cast.author.pfp_url || "",
        },
        text: cast.text,
        timestamp: cast.timestamp,
        parent_hash: cast.parent_hash,
        parent_url: cast.parent_url,
        root_parent_url: cast.root_parent_url,
        thread_hash: cast.thread_hash,
        embeds: cast.embeds,
        reactions: cast.reactions,
        replies: cast.replies,
        channel: cast.channel
          ? {
              id: cast.channel.id,
              name: cast.channel.name,
              image_url: cast.channel.image_url,
            }
          : null,
      }));
    } catch (error) {
      if (isApiErrorResponse(error)) {
        throw new Error(
          `Failed to fetch feed for channel ${channelId}: ${JSON.stringify(error.response.data)}`,
        );
      }
      throw new Error(`Failed to fetch feed for channel ${channelId}: ${error}`);
    }
  },
};
