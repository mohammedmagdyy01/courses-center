import { z } from "zod";

export const createEnrollmentSchema = z.object({
  courseId: z.string().min(1),
});

export const updateEnrollmentSchema = z.object({
  status: z.enum(["ACTIVE", "COMPLETED", "CANCELLED"]),
});

export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
export type UpdateEnrollmentInput = z.infer<typeof updateEnrollmentSchema>;
