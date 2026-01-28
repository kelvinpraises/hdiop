import { createServerAdapter } from "@whatwg-node/server";
import { newHttpBatchRpcResponse } from "capnweb";
import { Router } from "express";

import { protect } from "@/interfaces/rpc/external/middleware/auth";
import { AuditTarget } from "@/interfaces/rpc/external/targets/audit-target";
import { AuthTarget } from "@/interfaces/rpc/external/targets/auth-target";
import { BountyTarget } from "@/interfaces/rpc/external/targets/bounty-target";
import { NotificationTarget } from "@/interfaces/rpc/external/targets/notification-target";
import { PortfolioTarget } from "@/interfaces/rpc/external/targets/portfolio-target";
import { SkillTarget } from "@/interfaces/rpc/external/targets/skill-target";

async function externalRpcHandler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  let target;

  switch (true) {
    case pathname.endsWith("/auth"):
      target = new AuthTarget();
      break;
    case pathname.endsWith("/portfolio"):
      target = new PortfolioTarget();
      break;
    case pathname.endsWith("/bounty"):
      target = new BountyTarget();
      break;
    case pathname.endsWith("/audit"):
      target = new AuditTarget();
      break;
    case pathname.endsWith("/notification"):
      target = new NotificationTarget();
      break;
    case pathname.endsWith("/skill"):
      target = new SkillTarget();
      break;
    default:
      return new Response(JSON.stringify({ error: "Unknown RPC target" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
  }

  try {
    const response = await newHttpBatchRpcResponse(request, target);
    return response;
  } catch (error) {
    console.error("External RPC request error:", error);
    return new Response(
      JSON.stringify({
        error: "External RPC error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

const rpcAdapter = createServerAdapter(externalRpcHandler);

const router = Router();

// Auth endpoint is unprotected (for login)
router.post("/auth", rpcAdapter);

// Apply authentication middleware to all other routes
router.use(protect);

router.post("/portfolio", rpcAdapter);
router.post("/bounty", rpcAdapter);
router.post("/audit", rpcAdapter);
router.post("/notification", rpcAdapter);
router.post("/skill", rpcAdapter);

export default router;
