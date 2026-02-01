// Binding module for storage extension
// This receives innerBindings from workerd and constructs the StorageExtension

import { StorageExtension } from "agentix-internal:storage-impl";

interface BindingEnv {
  portfolioId?: string;
  providerId: string;
  storageScope: "isolated";
  apiBaseUrl?: string;
}

function makeBinding(env: BindingEnv): StorageExtension {
  const rpcUrl = env.apiBaseUrl;

  if (!rpcUrl) {
    throw new Error("apiBaseUrl is required for storage binding");
  }

  return new StorageExtension(
    {
      portfolioId: env.portfolioId ? parseInt(env.portfolioId, 10) : undefined!,
      providerId: env.providerId,
      scope: env.storageScope,
    },
    rpcUrl,
  );
}

export default makeBinding;
