import { RpcTarget } from "capnweb";

import { skillStorageService } from "@/services/system/skill/skill-storage-service";

/**
 * Storage RPC Target (Internal)
 * Provides skill isolated storage access via Cap'n Web RPC
 */
export class StorageTarget extends RpcTarget {
  async getIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
  }): Promise<any | null> {
    return await skillStorageService.getIsolatedStorage(
      config.portfolioId,
      config.providerId,
    );
  }

  async setIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
    data: any;
  }): Promise<void> {
    await skillStorageService.setIsolatedStorage(
      config.portfolioId,
      config.providerId,
      config.data,
    );
  }

  async deleteIsolatedStorage(config: {
    portfolioId: number;
    providerId: string;
  }): Promise<void> {
    await skillStorageService.deleteIsolatedStorage(config.portfolioId, config.providerId);
  }
}
