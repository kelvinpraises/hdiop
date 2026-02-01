import { spawn } from "child_process";
import { promises as fs } from "fs";
import { getRandomPort } from "get-port-please";
import path from "path";
import { fileURLToPath } from "url";

import { db } from "@/infrastructure/database/turso-connection";
import generateCapnp from "@/services/system/skill/workerd-capnp-generator";
import { ManagedProcess, SkillConfig } from "@/types/skill";
import { createConfigHash } from "@/utils/skill";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const activeProcesses = new Map<string, ManagedProcess>();

export const skillService = {
  async getOrServeSkill(
    portfolioId: number,
    providerId: string,
    config: SkillConfig,
    bountyActionId?: number,
  ) {
    const hash = createConfigHash(providerId, config);

    if (activeProcesses.has(hash)) {
      console.log(`[skill-service] Reusing existing worker for hash: ${hash}`);
      const managedProcess = activeProcesses.get(hash)!;
      managedProcess.lastUsed = Date.now();
      activeProcesses.set(hash, managedProcess);
      return { port: managedProcess.port };
    }

    console.log(`[skill-service] Creating new worker for hash: ${hash}`);
    const registryEntry = await db
      .selectFrom("skill_registry")
      .selectAll()
      .where("id", "=", providerId)
      .executeTakeFirst();

    if (!registryEntry) {
      throw new Error(`[skill-service] Provider '${providerId}' not found in registry.`);
    }

    // Resolve logic source (file:// for local, https:// for remote)
    let workerSource: string;
    const logicPath = registryEntry.logic_path;

    if (logicPath.startsWith("file://")) {
      // Local file - read from filesystem
      const filePath = logicPath.replace("file://", "");
      workerSource = await fs.readFile(filePath, "utf-8");
      console.log(`[skill-service] Loaded local skill from: ${filePath}`);
    } else {
      // Remote URL - fetch
      const response = await fetch(logicPath);
      if (!response.ok) {
        throw new Error(`Failed to fetch skill logic: ${response.status}`);
      }
      workerSource = await response.text();
      console.log(`[skill-service] Fetched remote skill from: ${logicPath}`);
    }

    // Transform database row to SkillProvider format
    const provider = {
      id: registryEntry.id,
      source: workerSource, // Now contains the actual code, not URL
      type: "module" as const,
      permissions: registryEntry.agx_manifest?.permissions || [],
    };

    const port = await getRandomPort();
    const tempDir = path.join(__dirname, "tmp", hash);
    const capnpConfigPath = path.join(tempDir, "config.capnp");

    try {
      // 1. Generate capnp config
      const capnpContent = await generateCapnp({
        port,
        provider,
        portfolioId,
        bountyActionId: bountyActionId ?? null,
        rpcUrl: "http://localhost:4848/rpc",
      });
      await fs.mkdir(tempDir, { recursive: true });
      await fs.writeFile(capnpConfigPath, capnpContent);

      // 2. Spawn workerd process
      console.log(`[skill-service] Spawning workerd on port ${port}`);
      const workerdProcess = spawn("npx", ["workerd", "serve", capnpConfigPath], {
        stdio: "pipe",
      });
      workerdProcess.stdout.on("data", (data) => {
        console.log(`[skill-service] workerd-${hash}-stdout: ${data.toString().trim()}`);
      });
      workerdProcess.stderr.on("data", (data) => {
        console.error(`[skill-service] workerd-${hash}-stderr: ${data.toString().trim()}`);
      });

      const managedProcess: ManagedProcess = {
        process: workerdProcess,
        port,
        hash,
        lastUsed: Date.now(),
        tempDir,
      };
      activeProcesses.set(hash, managedProcess);

      return { port };
    } catch (error) {
      console.error("[skill-service] Failed to create worker:", error);
      // Clean up temp dir only on error
      await fs.rm(tempDir, { recursive: true, force: true });
      throw error;
    }
  },

  async cleanupUnusedSkills() {
    const now = Date.now();
    const maxLifetime = 20 * 60 * 1000; // 20 minutes

    console.log("Running cleanup for unused skills...");
    for (const [hash, managedProcess] of activeProcesses.entries()) {
      if (now - managedProcess.lastUsed > maxLifetime) {
        console.log(
          `Terminating stale worker (hash: ${hash}, port: ${managedProcess.port})`,
        );
        managedProcess.process.kill("SIGTERM");

        // Clean up temp directory after process termination
        if (managedProcess.tempDir) {
          try {
            await fs.rm(managedProcess.tempDir, { recursive: true, force: true });
            console.log(`Cleaned up temp directory: ${managedProcess.tempDir}`);
          } catch (error) {
            console.error(
              `Failed to clean up temp directory ${managedProcess.tempDir}:`,
              error,
            );
          }
        }

        activeProcesses.delete(hash);
      }
    }
    console.log("Cleanup finished.");
  },
};
