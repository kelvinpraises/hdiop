import { RpcTarget } from "capnweb";

import { authService } from "@/services/system/auth-service";
import { AuthenticatedSession } from "@/interfaces/rpc/external/targets/authenticated-session";

/**
 * Auth RPC Target (External)
 * Public endpoint - no authentication required
 * Returns AuthenticatedSession on successful auth
 */
export class AuthTarget extends RpcTarget {
  async authenticate(params: { accessToken: string }): Promise<AuthenticatedSession> {
    const { user, portfolioId } = await authService.authenticateUser(params.accessToken);

    return new AuthenticatedSession(user.id, portfolioId);
  }
}
