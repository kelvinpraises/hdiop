export interface ScheduledTaskPromptParams {
  taskDescription: string;
  contextToRemember: any;
  status: string;
  title: string | null;
  deadline: string | null;
}

export const buildScheduledTaskPrompt = (params: ScheduledTaskPromptParams): string =>
  [
    "You scheduled a task to resume at this time.",
    "",
    `TASK: ${params.taskDescription}`,
    "",
    "CONTEXT YOU SAVED:",
    JSON.stringify(params.contextToRemember, null, 2),
    "",
    "CURRENT BOUNTY STATE:",
    `- Status: ${params.status}`,
    `- Title: ${params.title}`,
    `- Deadline: ${params.deadline}`,
    "",
    "Resume your work based on the task description and context above.",
  ]
    .filter(Boolean)
    .join("\n");
