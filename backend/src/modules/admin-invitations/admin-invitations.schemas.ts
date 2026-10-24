import { z } from "zod";
import { strongPasswordSchema } from "../auth/password.js";

export const createAdminInvitationSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const acceptAdminInvitationSchema = z.object({
  token: z.string().min(64).max(128),
  name: z.string().trim().min(2).max(100),
  password: strongPasswordSchema,
});

export type CreateAdminInvitationInput = z.infer<typeof createAdminInvitationSchema>;
export type AcceptAdminInvitationInput = z.infer<typeof acceptAdminInvitationSchema>;