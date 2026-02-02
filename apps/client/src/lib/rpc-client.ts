import { newHttpBatchRpcSession, RpcStub } from "capnweb";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4848";

export interface AuthTarget {
  authenticate(params: { accessToken: string }): Promise<AuthenticatedSession>;
}

export interface AuthenticatedSession {
  // Portfolio
  getPortfolio(): Promise<{
    id: number;
    walletAddress: string;
    policy: PortfolioPolicy;
    walletBalances: Record<string, string>;
  }>;
  updatePolicy(params: { policy: PortfolioPolicy }): Promise<{ success: boolean }>;
  getWalletBalances(): Promise<Record<string, string>>;

  // Bounty
  listBounties(params?: {
    status?: BountyActionStatus;
    limit?: number;
    offset?: number;
  }): Promise<BountyListItem[]>;
  getBountyDetails(params: { bountyActionId: number }): Promise<BountyDetails>;
  cancelBounty(params: { bountyActionId: number }): Promise<{ success: boolean }>;
  interruptBounty(params: {
    bountyActionId: number;
    instruction: string;
  }): Promise<{ success: boolean }>;
  requestBountyCreation(params: { prompt: string }): Promise<{ bountyActionId: number }>;

  // Audit
  getAuditLogs(params: {
    bountyActionId: number;
    includeInternal?: boolean;
  }): Promise<AuditLogItem[]>;
  addUserFeedback(params: {
    bountyActionId: number;
    feedback: string;
  }): Promise<{ success: boolean }>;

  // Notification
  getNotifications(params?: {
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<NotificationItem[]>;
  markNotificationRead(params: {
    notificationId: number;
  }): Promise<{ success: boolean }>;

  // Skill
  listAvailableSkills(params?: {
    limit?: number;
    offset?: number;
  }): Promise<SkillItem[]>;
  getSkillDetails(params: { skillId: string }): Promise<SkillDetails>;

  // Account
  deleteAccount(): Promise<{ success: boolean }>;
}

// Types
export type BountyActionStatus =
  | "DRAFTING"
  | "POSTED"
  | "MONITORING"
  | "EVALUATING"
  | "WINNER_SELECTED"
  | "PAID"
  | "EXPIRED"
  | "CANCELLED";

export interface PortfolioPolicy {
  creation_phase: {
    prompt: string;
    skills: string[];
  };
  evaluation_phase: {
    prompt: string;
    skills: string[];
  };
  decision_phase: {
    prompt: string;
    skills: string[];
  };
  budget_limits: {
    max_bounty_budget: number;
    daily_limit: number;
    monthly_limit: number;
  };
}

export interface BountyListItem {
  id: number;
  status: BountyActionStatus;
  title: string;
  description: string;
  reward: number;
  rewardAsset: string;
  deadline: string;
  poidhUrl: string | null;
  createdAt: string;
}

export interface BountyDetails {
  id: number;
  portfolioId: number;
  status: BountyActionStatus;
  title: string;
  description: string;
  requirements: string;
  reward: number;
  rewardAsset: string;
  deadline: string;
  poidhUrl: string | null;
  poidhBountyId: string | null;
  isPublicQueryable: boolean;
  createdAt: string;
  postedAt: string | null;
  completedAt: string | null;
}

export type AuditLogType =
  | "BOUNTY_CREATED"
  | "SKILL_ATTACHED"
  | "BOUNTY_POSTED"
  | "SUBMISSION_RECEIVED"
  | "AI_EVALUATION"
  | "WINNER_SELECTED"
  | "PAYMENT_SENT"
  | "USER_FEEDBACK"
  | "AI_THOUGHT"
  | "BOUNTY_EXPIRED"
  | "BOUNTY_CANCELLED";

export interface AuditLogItem {
  id: number;
  type: AuditLogType;
  content: Record<string, any>;
  confidenceScore: number | null;
  isInternal: boolean;
  createdAt: string;
}

export type NotificationType =
  | "LOW_FUNDS"
  | "BOUNTY_EXPIRED"
  | "WINNER_SELECTED"
  | "PAYMENT_FAILED"
  | "SKILL_ERROR"
  | "SYSTEM_ALERT";

export type NotificationSeverity = "info" | "warning" | "error" | "critical";

export interface NotificationItem {
  id: number;
  type: NotificationType;
  message: string;
  severity: NotificationSeverity;
  isRead: boolean;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface SkillItem {
  id: string;
  name: string;
  version: string;
  providerId: string;
  author: string;
  description: string;
  features: string[];
  sourceUrl: string;
}

export interface SkillDetails {
  id: string;
  name: string;
  version: string;
  providerId: string;
  author: string;
  logicPath: string;
  agxManifest: {
    description: string;
    storage_schema?: Record<string, any>;
    api_endpoints?: Record<string, string>;
    features?: string[];
    permissions?: string[];
  };
  sourceUrl: string;
  discoveredAt: string;
  lastValidatedAt: string;
}

/**
 * Authenticate with Privy access token and get RPC session
 */
export async function authenticateRpcSession(
  accessToken: string
): Promise<RpcStub<AuthenticatedSession>> {
  const batch = newHttpBatchRpcSession<AuthTarget>(`${API_URL}/rpc/external/auth`);
  const session = await batch.authenticate({ accessToken });
  return session;
}
