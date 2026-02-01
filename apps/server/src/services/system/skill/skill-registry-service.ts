import type { SkillRegistry } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";

/**
 * Skill Registry Service
 *
 * Centralized service for skill registry queries.
 */
export const skillRegistryService = {
  /**
   * List all available skills
   */
  async listSkills(options?: {
    limit?: number;
    offset?: number;
  }): Promise<SkillRegistry[]> {
    let query = db.selectFrom("skill_registry").selectAll().orderBy("name", "asc");

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    if (options?.offset) {
      query = query.offset(options.offset);
    }

    return (await query.execute()) as SkillRegistry[];
  },

  /**
   * Get skill by ID
   */
  async getSkillById(skillId: string): Promise<SkillRegistry> {
    const skill = await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("id", "=", skillId)
      .executeTakeFirstOrThrow();

    return skill as SkillRegistry;
  },

  /**
   * Get skill by provider ID
   */
  async getSkillByProviderId(providerId: string): Promise<SkillRegistry | null> {
    const skill = await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("provider_id", "=", providerId)
      .executeTakeFirst();

    return skill ? (skill as SkillRegistry) : null;
  },
};
