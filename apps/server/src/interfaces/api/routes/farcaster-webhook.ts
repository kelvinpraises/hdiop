import { Router } from "express";

import webhookController from "@/interfaces/api/controllers/webhookController";
import { validateNeynarWebhook } from "@/interfaces/api/middleware/webhook-validation";

const router = Router();

router.post("/", validateNeynarWebhook, webhookController.handleFarcasterWebhook);

export default router;
