import { createHmac } from "crypto";
import { Request, Response, NextFunction } from "express";

/**
 * Validate Neynar webhook signature
 * https://docs.neynar.com/docs/how-to-verify-the-incoming-webhooks-using-signatures
 * 
 * IMPORTANT: This middleware requires raw body access.
 * Express must be configured with express.text() or express.raw() middleware
 * to preserve the raw request body for HMAC validation.
 */
export function validateNeynarWebhook(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const webhookSecret = process.env.NEYNAR_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("NEYNAR_WEBHOOK_SECRET not configured");
    return res.status(500).json({ error: "Webhook secret not configured" });
  }

  const signature = req.headers["x-neynar-signature"] as string;

  if (!signature) {
    console.error("Missing X-Neynar-Signature header");
    return res.status(401).json({ error: "Missing signature" });
  }

  try {
    // Get raw body (must be preserved by express.text() or express.raw())
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);
    
    const hmac = createHmac("sha512", webhookSecret);
    hmac.update(rawBody);
    const generatedSignature = hmac.digest("hex");

    if (generatedSignature !== signature) {
      console.error("Invalid webhook signature");
      console.error(`Expected: ${generatedSignature}`);
      console.error(`Received: ${signature}`);
      return res.status(401).json({ error: "Invalid signature" });
    }

    if (typeof req.body === "string") {
      req.body = JSON.parse(req.body);
    }

    next();
  } catch (error) {
    console.error("Error validating webhook signature:", error);
    return res.status(500).json({ error: "Signature validation failed" });
  }
}
