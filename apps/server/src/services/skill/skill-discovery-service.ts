import { createHash } from "crypto";
import { sql, type Insertable } from "kysely";

import type { SkillRegistryTable } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";

interface AGXManifest {
  name: string;
  version: string;
  description: string;
  author: string;
  logic: string;
  storage_schema?: Record<string, any>;
  api_endpoints?: Record<string, string>;
  features?: string[];
  permissions?: string[];
  created_at?: string;
}

interface DiscoveredSkill {
  agx_manifest: AGXManifest;
  folder_name: string;
  source_url: string;
}

interface DiscoveryResult {
  discovered: number;
  updated: string[];
  new: string[];
  errors: Array<{ folder: string; error: string }>;
}

/**
 * Skill Discovery Service
 *
 * Scans a GitHub repository for skill providers with AGX.json manifests
 * and updates the skill_registry table with discovered skills.
 */
export class SkillDiscoveryService {
  private readonly GITHUB_REPO_URL: string;
  private readonly GITHUB_RAW_BASE: string;

  constructor() {
    this.GITHUB_REPO_URL =
      process.env.SKILLS_REPO_URL ||
      "https://api.github.com/repos/kelvinpraises/hdiop-skills/contents";

    this.GITHUB_RAW_BASE =
      process.env.SKILLS_RAW_BASE ||
      "https://raw.githubusercontent.com/kelvinpraises/hdiop-skills/main";
  }

  /**
   * Discover skills from the GitHub repository
   */
  async discoverSkills(): Promise<DiscoveryResult> {
    const result: DiscoveryResult = {
      discovered: 0,
      updated: [],
      new: [],
      errors: [],
    };

    try {
      // Fetch root directory contents
      const response = await fetch(this.GITHUB_REPO_URL, {
        headers: {
          Accept: "application/vnd.github.v3+json",
          ...(process.env.GITHUB_TOKEN && {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
          }),
        },
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
      }

      const contents = (await response.json()) as Array<{
        name: string;
        type: string;
        path: string;
      }>;

      // Filter for directories (potential skill folders)
      const skillFolders = contents.filter(
        (item) => item.type === "dir" && !item.name.startsWith(".")
      );

      console.log(`Found ${skillFolders.length} potential skill folders`);

      // Process each folder
      for (const folder of skillFolders) {
        try {
          const discovered = await this.processSkillFolder(folder.name, folder.path);

          if (discovered) {
            result.discovered++;

            // Compute content hash and upsert
            const registryId = this.computeContentHash(discovered.agx_manifest);
            const inserted = await this.upsertSkillRegistry(registryId, discovered);

            if (inserted) {
              result.new.push(registryId);
            } else {
              result.updated.push(registryId);
            }
          }
        } catch (error) {
          result.errors.push({
            folder: folder.name,
            error: error instanceof Error ? error.message : "Unknown error",
          });
          console.error(`Error processing folder ${folder.name}:`, error);
        }
      }

      console.log("Skill discovery completed:", result);
      return result;
    } catch (error) {
      console.error("Skill discovery failed:", error);
      throw error;
    }
  }

  /**
   * Process a single skill folder
   */
  private async processSkillFolder(
    folderName: string,
    folderPath: string
  ): Promise<DiscoveredSkill | null> {
    // Fetch AGX.json from the folder
    const agxJsonUrl = `${this.GITHUB_RAW_BASE}/${folderPath}/AGX.json`;

    const response = await fetch(agxJsonUrl, {
      headers: {
        ...(process.env.GITHUB_TOKEN && {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        }),
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        console.log(`Skipping ${folderName}: No AGX.json found`);
        return null;
      }
      throw new Error(`Failed to fetch AGX.json: ${response.status}`);
    }

    const agxManifest = (await response.json()) as AGXManifest;

    // Validate manifest
    this.validateManifest(agxManifest, folderName);

    return {
      agx_manifest: agxManifest,
      folder_name: folderName,
      source_url: `${this.GITHUB_REPO_URL}/../blob/main/${folderPath}`,
    };
  }

  /**
   * Validate AGX.json manifest structure
   */
  private validateManifest(manifest: AGXManifest, folderName: string): void {
    const required = ["name", "version", "description", "author", "logic"];

    for (const field of required) {
      if (!(field in manifest)) {
        throw new Error(`Missing required field '${field}' in ${folderName}/AGX.json`);
      }
    }
  }

  /**
   * Compute content hash for versioning (SHA256 of AGX.json)
   */
  private computeContentHash(manifest: AGXManifest): string {
    const content = JSON.stringify(manifest, Object.keys(manifest).sort());
    return createHash("sha256").update(content).digest("hex");
  }

  /**
   * Generate provider_id from name and author (slugified)
   */
  private generateProviderId(name: string, author: string): string {
    const slugify = (text: string) =>
      text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_-]+/g, "-")
        .replace(/^-+|-+$/g, "");

    return `${slugify(name)}-${slugify(author)}`;
  }

  /**
   * Upsert skill to registry
   * Returns true if new entry was created, false if updated
   */
  private async upsertSkillRegistry(
    registryId: string,
    discovered: DiscoveredSkill
  ): Promise<boolean> {
    const { agx_manifest, source_url } = discovered;

    // Check if exists
    const existing = await db
      .selectFrom("skill_registry")
      .select("id")
      .where("id", "=", registryId)
      .executeTakeFirst();

    const providerId = this.generateProviderId(agx_manifest.name, agx_manifest.author);

    const registryData: Omit<Insertable<SkillRegistryTable>, "discovered_at"> = {
      id: registryId,
      name: agx_manifest.name,
      version: agx_manifest.version,
      provider_id: providerId,
      author: agx_manifest.author,
      logic_path: agx_manifest.logic,
      agx_manifest: JSON.stringify({
        description: agx_manifest.description,
        storage_schema: agx_manifest.storage_schema,
        api_endpoints: agx_manifest.api_endpoints,
        features: agx_manifest.features,
        permissions: agx_manifest.permissions,
        created_at: agx_manifest.created_at,
      }),
      source_url,
    };

    if (existing) {
      // Update existing entry
      await db
        .updateTable("skill_registry")
        .set({
          ...registryData,
          last_validated_at: sql`CURRENT_TIMESTAMP`,
        })
        .where("id", "=", registryId)
        .execute();

      console.log(`Updated skill registry: ${agx_manifest.name} (${registryId})`);
      return false;
    } else {
      // Insert new entry
      await db
        .insertInto("skill_registry")
        .values(registryData as any)
        .execute();

      console.log(`Inserted new skill: ${agx_manifest.name} (${registryId})`);
      return true;
    }
  }

  /**
   * Get all skills from registry
   */
  async getAllSkills() {
    return await db.selectFrom("skill_registry").selectAll().execute();
  }

  /**
   * Get skill by ID
   */
  async getSkillById(id: string) {
    return await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();
  }
}

// Export singleton instance
export const skillDiscoveryService = new SkillDiscoveryService();
