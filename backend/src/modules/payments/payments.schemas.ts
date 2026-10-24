import { z } from "zod";

export const createPaymentSchema = z.object({
  enrollmentId: z.string().min(1),
  platformPaymentAccountId: z.string().min(1),
  method: z.enum(["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH", "MANUAL_TRANSFER"]).default("MANUAL_TRANSFER"),
  transactionRef: z.string().trim().min(3).max(100),
  proofUrl: z.string().url().max(500).nullable().optional(),
  proofPublicId: z.string().min(1).nullable().optional(),
}).refine((data) => data.proofPublicId || data.proofUrl?.startsWith("https://res.cloudinary.com/"), {
  message: "A payment proof uploaded through the platform is required",
  path: ["proofUrl"],
});

export const reviewPaymentSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  rejectionReason: z.string().trim().min(3).max(500).nullable().optional(),
});

export const refundPaymentSchema = z.object({
  refundReference: z.string().trim().min(3).max(100),
  reason: z.string().trim().min(10).max(1000),
  refundSent: z.literal(true),
});

export const paymentAccountSchema = z.object({
  method: z.enum(["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH"]),
  label: z.string().trim().min(2).max(100),
  value: z.string().trim().min(3).max(150),
  accountName: z.string().trim().max(150).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const platformPaymentAccountSchema = z.object({
  method: z.enum(["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH"]),
  label: z.string().trim().min(2).max(100),
  value: z.string().trim().min(3).max(150),
  accountName: z.string().trim().max(150).nullable().optional(),
  instructions: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updatePlatformPaymentAccountSchema = platformPaymentAccountSchema.partial()
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export const platformCommissionSchema = z.object({
  commissionPercent: z.number().min(0).max(100).multipleOf(0.01),
});

export const trainerPayoutSchema = z.object({
  trainerId: z.string().min(1),
  payoutAccountId: z.string().min(1),
  amount: z.number().positive().max(1_000_000_000).multipleOf(0.01),
  transferReference: z.string().trim().min(3).max(100),
  note: z.string().trim().max(500).optional(),
});

export const confirmTrainerPayoutSchema = z.object({
  confirmed: z.literal(true),
  confirmationNote: z.string().trim().max(500).optional(),
});

export const disputeTrainerPayoutSchema = z.object({
  disputeNote: z.string().trim().min(10).max(1000),
});

export const resolveTrainerPayoutDisputeSchema = z.object({
  resolution: z.enum(["CONFIRMED", "CANCELLED"]),
  resolutionNote: z.string().trim().min(10).max(1000),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ReviewPaymentInput = z.infer<typeof reviewPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
export type PaymentAccountInput = z.infer<typeof paymentAccountSchema>;
export type PlatformPaymentAccountInput = z.infer<typeof platformPaymentAccountSchema>;
export type PlatformCommissionInput = z.infer<typeof platformCommissionSchema>;
export type TrainerPayoutInput = z.infer<typeof trainerPayoutSchema>;
export type ConfirmTrainerPayoutInput = z.infer<typeof confirmTrainerPayoutSchema>;
export type DisputeTrainerPayoutInput = z.infer<typeof disputeTrainerPayoutSchema>;
export type ResolveTrainerPayoutDisputeInput = z.infer<typeof resolveTrainerPayoutDisputeSchema>;
