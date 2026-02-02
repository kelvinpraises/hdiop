import * as creationTools from "@/interfaces/neural/tools/creation";
import * as decisionTools from "@/interfaces/neural/tools/decision";
import * as executionTools from "@/interfaces/neural/tools/execution";
import * as journalTools from "@/interfaces/neural/tools/journal";
import * as monitoringTools from "@/interfaces/neural/tools/monitoring";
import * as socialTools from "@/interfaces/neural/tools/social";

export const allTools = {
  ...creationTools,
  ...decisionTools,
  // ...executionTools,
  ...journalTools,
  ...monitoringTools,
  ...socialTools,
};
