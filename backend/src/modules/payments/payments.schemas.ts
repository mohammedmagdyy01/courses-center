import { z } from "zod";

export const createPaymentSchema = z.object({
  enrollmentId: z.string().min(1),
  transactionRef: z.string().trim().min(3).max(100),
  proofUrl: z.string().url().max(500).nullable().optional(),
});

export const reviewPaymentSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  rejectionReason: z.string().trim().min(3).max(500).nullable().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ReviewPaymentInput = z.infer<typeof reviewPaymentSchema>;
