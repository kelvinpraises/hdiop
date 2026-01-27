import { createHash } from "crypto";

import { SkillConfig } from "@/types/skill";

export function createConfigHash(providerId: string, config: SkillConfig): string {
  const hash = createHash("sha256");
  hash.update(providerId);
  hash.update(JSON.stringify(config, Object.keys(config).sort()));
  return hash.digest("hex");
}
