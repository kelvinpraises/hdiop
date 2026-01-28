import { Request, Response } from "express";

import { mentionQueue } from "@/infrastructure/queue/config";

interface WebhookCastCreatedData {
  created_at: number;
  type: "cast.created";
  data: {
    object: "cast";
    hash: string;
    thread_hash: string;
    parent_hash?: string;
    parent_url?: string;
    root_parent_url?: string;
    parent_author: {
      fid: number | null;
    };
    author: {
      object: "user";
      fid: number;
      custody_address: string;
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
      active_status: string;
    };
    text: string;
    timestamp: string;
    embeds: Array<any>;
    reactions: {
      likes: Array<any>;
      recasts: Array<any>;
    };
    replies: {
      count: number;
    };
    mentioned_profiles: Array<{
      fid: number;
      username: string;
    }>;
  };
}

const webhookController = {
  async handleFarcasterWebhook(req: Request, res: Response) {
    try {
      const event = req.body as WebhookCastCreatedData;

      // Validate event type
      if (event.type !== "cast.created") {
        console.log(`Ignoring webhook event type: ${event.type}`);
        return res.status(200).json({ status: "ignored" });
      }

      const { data } = event;

      console.log(`[webhook] Received mention from @${data.author.username}`);
      console.log(`[webhook] Cast hash: ${data.hash}`);
      console.log(`[webhook] Text: ${data.text}`);
      console.log(`[webhook] Parent hash: ${data.parent_hash || "none"}`);
      console.log(`[webhook] Parent URL: ${data.parent_url || "none"}`);

      // Push to mention queue with full context
      await mentionQueue.add("process-mention", {
        castHash: data.hash,
        authorFid: data.author.fid,
        text: data.text,
        parentHash: data.parent_hash,
        parentUrl: data.parent_url,
        rootParentUrl: data.root_parent_url,
        threadHash: data.thread_hash,
      });

      // Return 200 immediately to acknowledge receipt
      return res.status(200).json({ status: "received" });
    } catch (error) {
      console.error("[webhook] Error processing Farcaster webhook:", error);
      // Still return 200 to prevent Neynar from retrying
      return res.status(200).json({ status: "error", error: String(error) });
    }
  },
};

export default webhookController;
