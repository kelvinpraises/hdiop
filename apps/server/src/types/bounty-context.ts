import { z } from "zod";

export const BountyRuntimeContextSchema = z.object({
  bountyActionId: z.number(),
  portfolioId: z.number(),
});

export type BountyRuntimeContext = z.infer<typeof BountyRuntimeContextSchema>;
