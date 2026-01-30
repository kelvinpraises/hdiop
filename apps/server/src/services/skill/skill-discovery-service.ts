import { createHash } from "crypto";
import { promises as fs } from "fs";
import { sql, type Insertable } from "kysely";
import path from "path";

import type { SkillRegistryTable } from "@/infrastructure/database/schema";
import { db } from "@/infrastructure/database/turso-connection";

interface AGXManifest {
  name: string;
  version: string;
  description: string;
  author: string;
  icon?: string;
  logic: string;
  ui?: {
    entry: string;
    supports_iframe?: boolean;
    responsive?: boolean;
    dimensions?: string;
  };
  permissions?: string[];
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
  private readonly LOCAL_SKILLS_PATH: string;
  private readonly isDevMode: boolean;

  constructor() {
    this.isDevMode = process.env.NODE_ENV === "development" || process.env.SKILLS_MODE === "local";
    
    this.GITHUB_REPO_URL =
      process.env.SKILLS_REPO_URL ||
      "https://api.github.com/repos/kelvinpraises/hdiop-skills/contents";

    this.GITHUB_RAW_BASE =
      process.env.SKILLS_RAW_BASE ||
      "https://raw.githubusercontent.com/kelvinpraises/hdiop-skills/main";

    // Path to local skills folder (apps/skills)
    // Go up from apps/server to workspace root, then to apps/skills
    const serverDir = process.cwd(); // apps/server
    const workspaceRoot = path.resolve(serverDir, ".."); // workspace root (one level up from apps/server)
    this.LOCAL_SKILLS_PATH = path.join(workspaceRoot, "apps", "skills");
  }

  /**
   * Discover skills from GitHub or local filesystem
   */
  async discoverSkills(): Promise<DiscoveryResult> {
    if (this.isDevMode) {
      console.log("[skill-discovery] Running in DEV mode - scanning local skills");
      return this.discoverLocalSkills();
    } else {
      console.log("[skill-discovery] Running in PROD mode - scanning GitHub");
      return this.discoverGitHubSkills();
    }
  }

  /**
   * Discover skills from local filesystem (dev mode)
   */
  private async discoverLocalSkills(): Promise<DiscoveryResult> {
    const result: DiscoveryResult = {
      discovered: 0,
      updated: [],
      new: [],
      errors: [],
    };

    try {
      // Check if skills directory exists
      try {
        await fs.access(this.LOCAL_SKILLS_PATH);
      } catch {
        console.log(`[skill-discovery] Skills directory not found: ${this.LOCAL_SKILLS_PATH}`);
        return result;
      }

      // Read all folders in apps/skills
      const entries = await fs.readdir(this.LOCAL_SKILLS_PATH, { withFileTypes: true });
      const skillFolders = entries.filter(
        (entry) => entry.isDirectory() && !entry.name.startsWith(".")
      );

      console.log(`[skill-discovery] Found ${skillFolders.length} potential skill folders`);

      // Process each folder
      for (const folder of skillFolders) {
        try {
          const discovered = await this.processLocalSkillFolder(folder.name);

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
          console.error(`[skill-discovery] Error processing folder ${folder.name}:`, error);
        }
      }

      console.log("[skill-discovery] Local discovery completed:", result);
      return result;
    } catch (error) {
      console.error("[skill-discovery] Local discovery failed:", error);
      throw error;
    }
  }

  /**
   * Process a local skill folder
   */
  private async processLocalSkillFolder(folderName: string): Promise<DiscoveredSkill | null> {
    const skillPath = path.join(this.LOCAL_SKILLS_PATH, folderName);
    const agxJsonPath = path.join(skillPath, "agx.json");

    // Check if agx.json exists
    try {
      await fs.access(agxJsonPath);
    } catch {
      console.log(`[skill-discovery] Skipping ${folderName}: No agx.json found`);
      return null;
    }

    // Read and parse agx.json
    const agxContent = await fs.readFile(agxJsonPath, "utf-8");
    const agxManifest = JSON.parse(agxContent) as AGXManifest;

    // Validate manifest
    this.validateManifest(agxManifest, folderName);

    // Resolve logic path (relative to skill folder)
    const logicPath = path.join(skillPath, agxManifest.logic);
    
    // Check if logic file exists
    try {
      await fs.access(logicPath);
    } catch {
      throw new Error(`Logic file not found: ${agxManifest.logic}`);
    }

    // Convert to file:// URL for local access
    const logicUrl = `file://${logicPath}`;

    return {
      agx_manifest: { ...agxManifest, logic: logicUrl },
      folder_name: folderName,
      source_url: `local://${skillPath}`,
    };
  }

  /**
   * Discover skills from GitHub repository (prod mode)
   */
  private async discoverGitHubSkills(): Promise<DiscoveryResult> {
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
          const discovered = await this.processGitHubSkillFolder(folder.name, folder.path);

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
   * Process a GitHub skill folder
   */
  private async processGitHubSkillFolder(
    folderName: string,
    folderPath: string
  ): Promise<DiscoveredSkill | null> {
    // Fetch agx.json from the folder (lowercase)
    const agxJsonUrl = `${this.GITHUB_RAW_BASE}/${folderPath}/agx.json`;

    const response = await fetch(agxJsonUrl, {
      headers: {
        ...(process.env.GITHUB_TOKEN && {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        }),
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        console.log(`Skipping ${folderName}: No agx.json found`);
        return null;
      }
      throw new Error(`Failed to fetch agx.json: ${response.status}`);
    }

    const agxManifest = (await response.json()) as AGXManifest;

    // Validate manifest
    this.validateManifest(agxManifest, folderName);

    // Convert logic path to full URL
    const logicUrl = `${this.GITHUB_RAW_BASE}/${folderPath}/${agxManifest.logic}`;

    return {
      agx_manifest: { ...agxManifest, logic: logicUrl },
      folder_name: folderName,
      source_url: `${this.GITHUB_REPO_URL}/../blob/main/${folderPath}`,
    };
  }

  /**
   * Validate agx.json manifest structure
   */
  private validateManifest(manifest: AGXManifest, folderName: string): void {
    const required = ["name", "version", "description", "author", "logic"];

    for (const field of required) {
      if (!(field in manifest)) {
        throw new Error(`Missing required field '${field}' in ${folderName}/agx.json`);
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
      last_validated_at: new Date() as any,
    };

    if (existing) {
      // Update existing entry - exclude auto-generated fields
      const { created_at, updated_at, ...updateData } = registryData;
      await db
        .updateTable("skill_registry")
        .set({
          ...updateData,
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
