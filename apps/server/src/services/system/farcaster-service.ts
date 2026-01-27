import { NeynarAPIClient } from "@neynar/nodejs-sdk";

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
  parent_hash?: string;
  parent_url?: string;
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

function createNeynarClient(): NeynarAPIClient {
  const apiKey = process.env.NEYNAR_API_KEY;

  if (!apiKey) {
    throw new Error("NEYNAR_API_KEY not found in environment variables");
  }

  return new NeynarAPIClient(apiKey);
}

const client = createNeynarClient();

export const farcasterService = {
  /**
   * Publish a cast (post)
   */
  async publishCast(
    text: string,
    parentHash?: string
  ): Promise<{ hash: string }> {
    const signerUuid = process.env.FARCASTER_SIGNER_UUID;

    if (!signerUuid) {
      throw new Error("FARCASTER_SIGNER_UUID not found in environment variables");
    }

    try {
      const result = await client.publishCast(signerUuid, text, {
        replyTo: parentHash,
      });

      return {
        hash: result.hash,
      };
    } catch (error) {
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
      `sendDirectCast not yet implemented. Would send to FID ${recipientFid}: ${text}`
    );
    throw new Error("Direct casts not yet supported by Neynar SDK");
  },

  /**
   * Get user feed - Placeholder
   */
  async getFeed(fid: number, limit: number = 25): Promise<Cast[]> {
    try {
      const result = await client.fetchFeed("filter", {
        filterType: "fids",
        fids: [fid],
        limit,
      });

      return result.casts.map((cast: any) => ({
        hash: cast.hash,
        author: {
          fid: cast.author.fid,
          username: cast.author.username,
          display_name: cast.author.display_name,
          pfp_url: cast.author.pfp_url,
        },
        text: cast.text,
        timestamp: cast.timestamp,
        parent_hash: cast.parent_hash,
        parent_url: cast.parent_url,
        embeds: cast.embeds,
        reactions: cast.reactions,
        replies: cast.replies,
      }));
    } catch (error) {
      throw new Error(`Failed to fetch feed for FID ${fid}: ${error}`);
    }
  },

  /**
   * Get cast by hash
   */
  async getCast(hash: string): Promise<Cast> {
    try {
      const result = await client.lookUpCastByHashOrWarpcastUrl(hash, "hash");

      return {
        hash: result.cast.hash,
        author: {
          fid: result.cast.author.fid,
          username: result.cast.author.username,
          display_name: result.cast.author.display_name,
          pfp_url: result.cast.author.pfp_url,
        },
        text: result.cast.text,
        timestamp: result.cast.timestamp,
        parent_hash: result.cast.parent_hash,
        parent_url: result.cast.parent_url,
        embeds: result.cast.embeds,
        reactions: result.cast.reactions,
        replies: result.cast.replies,
      };
    } catch (error) {
      throw new Error(`Failed to fetch cast ${hash}: ${error}`);
    }
  },

  /**
   * Get user by FID
   */
  async getUser(fid: number): Promise<User> {
    try {
      const result = await client.fetchBulkUsers([fid]);

      if (!result.users || result.users.length === 0) {
        throw new Error(`User with FID ${fid} not found`);
      }

      const user = result.users[0];

      return {
        fid: user.fid,
        username: user.username,
        display_name: user.display_name,
        pfp_url: user.pfp_url,
        profile: user.profile,
        follower_count: user.follower_count,
        following_count: user.following_count,
        verifications: user.verifications,
      };
    } catch (error) {
      throw new Error(`Failed to fetch user ${fid}: ${error}`);
    }
  },
};
