import { ColumnType, Generated, JSONColumnType, Selectable } from "kysely";

// Timestamp helpers
export type Timestamp = ColumnType<Date, string | undefined, never>;
export type UpdateableTimestamp = ColumnType<
  Date,
  string | undefined,
  string | undefined
>;

// Users table - Farcaster-based authentication via Privy
export interface UsersTable {
  id: Generated<number>;
  privy_did: string; // Privy DID (UNIQUE)
  fid: number; // Farcaster ID (UNIQUE)
  username: string;
  created_at: Timestamp;
  updated_at: UpdateableTimestamp;
}

// Policy structure for bounty portfolios
export interface PortfolioPolicy {
  creation_phase: {
    prompt: string;
    skills: string[]; // skill_registry_id references
  };
  evaluation_phase: {
    prompt: string;
    skills: string[]; // skill_registry_id references
  };
  decision_phase: {
    prompt: string;
    skills: string[]; // skill_registry_id references
  };
  budget_limits: {
    max_bounty_budget: number;
    daily_limit: number;
    monthly_limit: number;
  };
}

// Bounty portfolios - One per user, contains wallet and policy
export interface BountyPortfoliosTable {
  id: Generated<number>;
  user_id: number; // FK to users (UNIQUE - 1:1 relationship)
  wallet_address: string;
  privy_wallet_id: string;
  policy_json: JSONColumnType<PortfolioPolicy, PortfolioPolicy, PortfolioPolicy>;
  wallet_balances: JSONColumnType<Record<string, string>, Record<string, string>, Record<string, string>>; // CAIP-19 asset ID -> amount
  last_bounty_created_at: Date | null; // Throttle bounty creation (prevent spam)
  created_at: Timestamp;
  updated_at: UpdateableTimestamp;
}

// Bounty action status state machine
export type BountyActionStatus =
  | "DRAFTING"
  | "POSTED"
  | "MONITORING"
  | "EVALUATING"
  | "WINNER_SELECTED"
  | "PAID"
  | "EXPIRED"
  | "CANCELLED";

// Bounty actions - Lifecycle of individual bounties
export interface BountyActionsTable {
  id: Generated<number>;
  portfolio_id: number; // FK to bounty_portfolios
  status: BountyActionStatus;
  title: string;
  description: string;
  requirements: string;
  reward: number;
  reward_asset: string; // CAIP-19 format (e.g., "eip155:8453/erc20:0x833...")
  deadline: Date;
  poidh_url: string | null;
  poidh_bounty_id: string | null;
  is_public_queryable: boolean; // Gates @ mentions from non-owners
  last_checked_at: Date | null; // Track when bounty was last polled for submissions
  created_at: Timestamp;
  updated_at: UpdateableTimestamp;
  posted_at: Date | null;
  completed_at: Date | null;
}

// Audit log types for transparent decision trail
export type AuditLogType =
  | "BOUNTY_CREATED"       // Agent created a bounty
  | "SKILL_ATTACHED"       // Agent attached an evaluation skill
  | "BOUNTY_POSTED"        // Agent posted bounty to poidh
  | "SUBMISSION_RECEIVED"  // New submission detected
  | "AI_EVALUATION"        // Agent evaluated a submission
  | "WINNER_SELECTED"      // Agent selected a winner
  | "PAYMENT_SENT"         // Payment executed to winner
  | "USER_FEEDBACK"        // User sent message to agent (triggers handleUserFeedback)
  | "AI_THOUGHT"           // Agent reasoning (isInternal=true: hidden, isInternal=false: visible to user)
  | "SKILL_UI_ATTACHMENT"  // Skill attached UI visualization
  | "BOUNTY_EXPIRED"       // Bounty deadline passed
  | "BOUNTY_CANCELLED";    // User cancelled bounty

// Audit logs - Immutable decision trail
export interface AuditLogsTable {
  id: Generated<number>;
  portfolio_id: number; // FK to bounty_portfolios
  bounty_action_id: number | null; // FK to bounty_actions (nullable for portfolio-level logs)
  type: AuditLogType;
  content: JSONColumnType<Record<string, any>, Record<string, any>, Record<string, any>>; // Reasoning, scores, decisions, metadata
  confidence_score: number | null;
  is_internal: boolean; // Hide from public queries
  created_at: Timestamp;
}

// AGX manifest structure
export interface AgxManifest {
  name: string;
  version: string;
  description: string;
  author: string;
  icon?: string;
  logic: string; // Path to worker script
  ui?: {
    entry: string;
    supports_iframe?: boolean;
    responsive?: boolean;
    dimensions?: string;
  };
  permissions?: string[]; // e.g., ["storage::isolated"]
  features?: string[];
  storage_schema?: Record<string, any>;
  api_endpoints?: Record<string, string>;
  metadata?: {
    created_at?: string;
    last_updated?: string;
    status?: string;
    [key: string]: any;
  };
}

// Skill registry - Global catalog of discovered skills
export interface SkillRegistryTable {
  id: string; // Content hash (SHA256) - PRIMARY KEY
  name: string;
  version: string;
  provider_id: string; // Slugified name-author
  author: string;
  logic_path: string; // Path to worker script
  agx_manifest: JSONColumnType<AgxManifest, AgxManifest, AgxManifest>;
  source_url: string;
  discovered_at: Date;
  last_validated_at: Date;
  created_at: Timestamp;
  updated_at: UpdateableTimestamp;
}

// Notification types
export type NotificationType =
  | "LOW_FUNDS"
  | "BOUNTY_EXPIRED"
  | "WINNER_SELECTED"
  | "PAYMENT_FAILED"
  | "SKILL_ERROR"
  | "SYSTEM_ALERT";

// Notification severity levels
export type NotificationSeverity = "info" | "warning" | "error" | "critical";

// Notifications - Info table for user actionable items
export interface NotificationsTable {
  id: Generated<number>;
  portfolio_id: number; // FK to bounty_portfolios
  type: NotificationType;
  message: string;
  severity: NotificationSeverity;
  is_read: boolean;
  metadata: JSONColumnType<Record<string, any>>; // Additional context
  created_at: Timestamp;
}

// Skill isolated storage - Per-portfolio, per-skill storage
export interface SkillIsolatedStorageTable {
  portfolio_id: number; // FK to bounty_portfolios (composite PK)
  provider_id: string; // Skill provider ID (composite PK)
  storage_json: JSONColumnType<any, any, any>; // Skill-specific data
  updated_at: UpdateableTimestamp;
}

// Database interface
export interface DB {
  users: UsersTable;
  bounty_portfolios: BountyPortfoliosTable;
  bounty_actions: BountyActionsTable;
  audit_logs: AuditLogsTable;
  skill_registry: SkillRegistryTable;
  notifications: NotificationsTable;
  skill_isolated_storage: SkillIsolatedStorageTable;
}

// Selectable types for queries
export type User = Selectable<UsersTable>;
export type BountyPortfolio = Selectable<BountyPortfoliosTable>;
export type BountyAction = Selectable<BountyActionsTable>;
export type AuditLog = Selectable<AuditLogsTable>;
export type SkillRegistry = Selectable<SkillRegistryTable>;
export type Notification = Selectable<NotificationsTable>;
