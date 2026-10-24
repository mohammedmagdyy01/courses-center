import { z } from "zod";

const lessonFields = {
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  contentUrl: z.string().url().max(500).nullable().optional(),
  position: z.number().int().positive(),
  isPublished: z.boolean().optional(),
};

export const createLessonSchema = z.object({
  courseId: z.string().min(1),
  ...lessonFields,
});

export const updateLessonSchema = z
  .object({
    title: lessonFields.title.optional(),
    description: lessonFields.description,
    contentUrl: lessonFields.contentUrl,
    position: lessonFields.position.optional(),
    isPublished: lessonFields.isPublished,
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export const updateProgressSchema = z.object({
  completed: z.boolean(),
  watchedSeconds: z.number().finite().nonnegative().optional(),
});

export type CreateLessonInput = z.infer<typeof createLessonSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;
export type UpdateProgressInput = z.infer<typeof updateProgressSchema>;
