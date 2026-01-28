import { RpcTarget } from "capnweb";

import { authService } from "@/services/system/auth-service";

/**
 * Auth RPC Target (External)
 * Handles Farcaster authentication and account management
 */
export class AuthTarget extends RpcTarget {
  async authenticateUser(params: { fid: number }): Promise<{
    userId: number;
    username: string;
    portfolioId: number;
  }> {
    const user = await authService.authenticateUser(params.fid);

    return {
      userId: user.id,
      username: user.username,
      portfolioId: user.portfolioId,
    };
  }

  async deleteAccount(params: { userId: number }): Promise<{ success: boolean }> {
    await authService.deleteUser(params.userId);

    return { success: true };
  }
}
