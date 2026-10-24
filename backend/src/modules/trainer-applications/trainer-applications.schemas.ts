import { z } from "zod";

export const createTrainerApplicationSchema = z.object({
  motivation: z.string().trim().min(30).max(3000),
  experience: z.string().trim().max(3000).optional().transform((value) => value || null),
});

export const reviewTrainerApplicationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(1000).optional().transform((value) => value || null),
}).refine((data) => data.status !== "REJECTED" || Boolean(data.reviewNote), {
  message: "A reason is required when rejecting an application",
  path: ["reviewNote"],
});

export type CreateTrainerApplicationInput = z.infer<typeof createTrainerApplicationSchema>;
export type ReviewTrainerApplicationInput = z.infer<typeof reviewTrainerApplicationSchema>;
