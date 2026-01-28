import { RpcTarget } from "capnweb";

import { db } from "@/infrastructure/database/turso-connection";
import { AgxManifest } from "@/infrastructure/database/schema";

/**
 * Skill RPC Target (External)
 * Provides read access to skill registry
 */
export class SkillTarget extends RpcTarget {
  async listAvailableSkills(params?: {
    limit?: number;
    offset?: number;
  }): Promise<
    Array<{
      id: string;
      name: string;
      version: string;
      providerId: string;
      author: string;
      description: string;
      features: string[];
      sourceUrl: string;
    }>
  > {
    let query = db
      .selectFrom("skill_registry")
      .select([
        "id",
        "name",
        "version",
        "provider_id",
        "author",
        "agx_manifest",
        "source_url",
      ])
      .orderBy("name", "asc");

    if (params?.limit) {
      query = query.limit(params.limit);
    }

    if (params?.offset) {
      query = query.offset(params.offset);
    }

    const skills = await query.execute();

    return skills.map((s) => {
      const manifest = s.agx_manifest as AgxManifest;
      return {
        id: s.id,
        name: s.name,
        version: s.version,
        providerId: s.provider_id,
        author: s.author,
        description: manifest.description,
        features: manifest.features || [],
        sourceUrl: s.source_url,
      };
    });
  }

  async getSkillDetails(params: { skillId: string }): Promise<{
    id: string;
    name: string;
    version: string;
    providerId: string;
    author: string;
    logicPath: string;
    agxManifest: AgxManifest;
    sourceUrl: string;
    discoveredAt: string;
    lastValidatedAt: string;
  }> {
    const skill = await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("id", "=", params.skillId)
      .executeTakeFirstOrThrow();

    return {
      id: skill.id,
      name: skill.name,
      version: skill.version,
      providerId: skill.provider_id,
      author: skill.author,
      logicPath: skill.logic_path,
      agxManifest: skill.agx_manifest as AgxManifest,
      sourceUrl: skill.source_url,
      discoveredAt: skill.discovered_at.toISOString(),
      lastValidatedAt: skill.last_validated_at.toISOString(),
    };
  }
}
