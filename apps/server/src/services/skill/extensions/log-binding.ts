// Binding module for log extension

import { LogExtension } from "agentix-internal:log-impl";

interface BindingEnv {
  portfolioId: string;
  bountyActionId?: string;
  apiBaseUrl: string;
}

function makeBinding(env: BindingEnv): LogExtension {
  const rpcUrl = env.apiBaseUrl;

  if (!rpcUrl) {
    throw new Error("apiBaseUrl is required for log binding");
  }

  const bountyActionId = env.bountyActionId ? parseInt(env.bountyActionId, 10) : null;

  return new LogExtension(
    rpcUrl,
    parseInt(env.portfolioId, 10),
    bountyActionId
  );
}

export default makeBinding;
