import { RpcTarget, newHttpBatchRpcSession } from "capnweb";

interface StorageConfig {
  portfolioId: number;
  providerId: string;
  scope: "isolated";
}

interface StorageRpcApi extends RpcTarget {
  getIsolatedStorage(params: { portfolioId: number; providerId: string }): Promise<string>;
  setIsolatedStorage(params: {
    portfolioId: number;
    providerId: string;
    data: any;
  }): Promise<void>;
  deleteIsolatedStorage(params: { portfolioId: number; providerId: string }): Promise<void>;
}

export class StorageExtension {
  #config: StorageConfig;
  #rpcUrl: string;

  constructor(config: StorageConfig, rpcUrl: string) {
    this.#config = config;
    this.#rpcUrl = rpcUrl;

    // Validate scoping requirements
    if (config.scope === "isolated" && !config.portfolioId) {
      throw new Error("Isolated storage requires portfolioId");
    }
  }

  async get(): Promise<string> {
    const batch = newHttpBatchRpcSession<StorageRpcApi>(this.#rpcUrl);

    return await batch.getIsolatedStorage({
      portfolioId: this.#config.portfolioId!,
      providerId: this.#config.providerId,
    });
  }

  async set(data: string): Promise<void> {
    const batch = newHttpBatchRpcSession<StorageRpcApi>(this.#rpcUrl);

    await batch.setIsolatedStorage({
      portfolioId: this.#config.portfolioId!,
      providerId: this.#config.providerId,
      data,
    });
  }

  async delete(): Promise<void> {
    const batch = newHttpBatchRpcSession<StorageRpcApi>(this.#rpcUrl);

    await batch.deleteIsolatedStorage({
      portfolioId: this.#config.portfolioId!,
      providerId: this.#config.providerId,
    });
  }

  ping() {
    return "echo from StorageExtension";
  }
}
