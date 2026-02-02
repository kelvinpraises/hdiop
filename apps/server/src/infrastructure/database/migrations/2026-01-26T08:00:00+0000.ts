import { Kysely, sql } from "kysely";

import { DB } from "@/infrastructure/database/schema";

export async function up(db: Kysely<DB>): Promise<void> {
  // Users table - Farcaster-based authentication via Privy
  await db.schema
    .createTable("users")
    .addColumn("id", "integer", (col) => col.primaryKey().autoIncrement())
    .addColumn("privy_did", "text", (col) => col.notNull().unique())
    .addColumn("fid", "integer", (col) => col.notNull().unique())
    .addColumn("username", "text", (col) => col.notNull())
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updated_at", "text")
    .execute();

  // Bounty portfolios table - One per user, contains wallet and policy
  await db.schema
    .createTable("bounty_portfolios")
    .addColumn("id", "integer", (col) => col.primaryKey().autoIncrement())
    .addColumn("user_id", "integer", (col) =>
      col.notNull().unique().references("users.id").onDelete("cascade"),
    )
    .addColumn("wallet_address", "text", (col) => col.notNull())
    .addColumn("privy_wallet_id", "text", (col) => col.notNull())
    .addColumn("policy_json", "text", (col) => col.notNull()) // JSON as TEXT (standard for SQLite)
    .addColumn("wallet_balances", "text", (col) => col.notNull()) // JSON as TEXT (standard for SQLite)
    .addColumn("last_bounty_created_at", "text") // Throttle bounty creation (prevent spam)
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updated_at", "text")
    .execute();

  // Skill registry table - Global catalog of discovered skills
  await db.schema
    .createTable("skill_registry")
    .addColumn("id", "text", (col) => col.primaryKey()) // Content hash (SHA256)
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("version", "text", (col) => col.notNull())
    .addColumn("provider_id", "text", (col) => col.notNull())
    .addColumn("author", "text", (col) => col.notNull())
    .addColumn("logic_path", "text", (col) => col.notNull())
    .addColumn("agx_manifest", "text", (col) => col.notNull()) // JSON
    .addColumn("source_url", "text", (col) => col.notNull())
    .addColumn("discovered_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("last_validated_at", "text", (col) => col.notNull())
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updated_at", "text")
    .execute();

  // Bounty actions table - Lifecycle of individual bounties
  await db.schema
    .createTable("bounty_actions")
    .addColumn("id", "integer", (col) => col.primaryKey().autoIncrement())
    .addColumn("portfolio_id", "integer", (col) =>
      col.notNull().references("bounty_portfolios.id").onDelete("cascade"),
    )
    .addColumn("status", "text", (col) =>
      col
        .notNull()
        .check(
          sql`status IN ('DRAFTING', 'POSTED', 'MONITORING', 'EVALUATING', 'WINNER_SELECTED', 'PAID', 'EXPIRED', 'CANCELLED')`,
        ),
    )
    .addColumn("title", "text", (col) => col.notNull())
    .addColumn("description", "text", (col) => col.notNull())
    .addColumn("requirements", "text", (col) => col.notNull())
    .addColumn("reward", "real", (col) => col.notNull())
    .addColumn("reward_asset", "text", (col) => col.notNull())
    .addColumn("deadline", "text", (col) => col.notNull())
    .addColumn("poidh_url", "text")
    .addColumn("poidh_bounty_id", "text")
    .addColumn("is_public_queryable", "integer", (col) => col.notNull().defaultTo(0)) // boolean
    .addColumn("last_checked_at", "text") // Track when bounty was last polled for submissions
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updated_at", "text")
    .addColumn("posted_at", "text")
    .addColumn("completed_at", "text")
    .execute();

  // Audit logs table - Immutable decision trail
  await db.schema
    .createTable("audit_logs")
    .addColumn("id", "integer", (col) => col.primaryKey().autoIncrement())
    .addColumn("portfolio_id", "integer", (col) =>
      col.notNull().references("bounty_portfolios.id").onDelete("cascade"),
    )
    .addColumn("bounty_action_id", "integer", (col) =>
      col.references("bounty_actions.id").onDelete("cascade"),
    )
    .addColumn("type", "text", (col) =>
      col
        .notNull()
        .check(
          sql`type IN ('BOUNTY_CREATED', 'SKILL_ATTACHED', 'BOUNTY_POSTED', 'SUBMISSION_RECEIVED', 'AI_EVALUATION', 'WINNER_SELECTED', 'PAYMENT_SENT', 'USER_FEEDBACK', 'AI_THOUGHT', 'SKILL_UI_ATTACHMENT', 'BOUNTY_EXPIRED', 'BOUNTY_CANCELLED')`,
        ),
    )
    .addColumn("content", "text", (col) => col.notNull()) // JSON
    .addColumn("confidence_score", "real")
    .addColumn("is_internal", "integer", (col) => col.notNull().defaultTo(0)) // boolean
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .execute();

  // Notifications table - User actionable items
  await db.schema
    .createTable("notifications")
    .addColumn("id", "integer", (col) => col.primaryKey().autoIncrement())
    .addColumn("portfolio_id", "integer", (col) =>
      col.notNull().references("bounty_portfolios.id").onDelete("cascade"),
    )
    .addColumn("type", "text", (col) =>
      col
        .notNull()
        .check(
          sql`type IN ('LOW_FUNDS', 'BOUNTY_EXPIRED', 'WINNER_SELECTED', 'PAYMENT_FAILED', 'SKILL_ERROR', 'SYSTEM_ALERT')`,
        ),
    )
    .addColumn("message", "text", (col) => col.notNull())
    .addColumn("severity", "text", (col) =>
      col.notNull().check(sql`severity IN ('info', 'warning', 'error', 'critical')`),
    )
    .addColumn("is_read", "integer", (col) => col.notNull().defaultTo(0)) // boolean
    .addColumn("metadata", "text", (col) => col.notNull()) // JSON
    .addColumn("created_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .execute();

  // Skill isolated storage table - Per-portfolio, per-skill storage for RPC
  await db.schema
    .createTable("skill_isolated_storage")
    .addColumn("portfolio_id", "integer", (col) => col.notNull())
    .addColumn("provider_id", "text", (col) => col.notNull())
    .addColumn("storage_json", "text", (col) => col.notNull())
    .addColumn("updated_at", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addPrimaryKeyConstraint("skill_isolated_storage_pk", ["portfolio_id", "provider_id"])
    .addForeignKeyConstraint(
      "skill_isolated_storage_portfolio_fk",
      ["portfolio_id"],
      "bounty_portfolios",
      ["id"],
      (cb) => cb.onDelete("cascade"),
    )
    .execute();

  // Create indexes for common queries
  await db.schema
    .createIndex("bounty_actions_portfolio_status_idx")
    .on("bounty_actions")
    .columns(["portfolio_id", "status"])
    .execute();

  await db.schema
    .createIndex("audit_logs_portfolio_idx")
    .on("audit_logs")
    .columns(["portfolio_id", "created_at"])
    .execute();

  await db.schema
    .createIndex("notifications_portfolio_unread_idx")
    .on("notifications")
    .columns(["portfolio_id", "is_read"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop in reverse order to respect foreign keys
  await db.schema.dropTable("skill_isolated_storage").ifExists().execute();
  await db.schema.dropTable("notifications").ifExists().execute();
  await db.schema.dropTable("audit_logs").ifExists().execute();
  await db.schema.dropTable("bounty_actions").ifExists().execute();
  await db.schema.dropTable("skill_registry").ifExists().execute();
  await db.schema.dropTable("bounty_portfolios").ifExists().execute();
  await db.schema.dropTable("users").ifExists().execute();
}
