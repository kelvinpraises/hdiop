import { Router } from "express";
import bountyController from "@/interfaces/api/controllers/bounty-controller";

const router = Router();

router.get("/:bountyActionId", bountyController.streamBountyLogs);

export default router;

