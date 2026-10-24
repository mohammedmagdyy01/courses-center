import { z } from "zod";

const courseFields = {
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  price: z.number().finite().nonnegative().refine((value) => /^\d+(\.\d{1,2})?$/.test(String(value)), {
    message: "Price must have at most two decimal places",
  }),
  discountPercent: z.number().int().min(0).max(100).default(0),
  categoryId: z.string().min(1),
  trainerId: z.string().min(1).optional(),
  isPublished: z.boolean().optional(),
};

export const createCourseSchema = z.object(courseFields);

export const updateCourseSchema = z
  .object({
    title: courseFields.title.optional(),
    description: courseFields.description,
    price: courseFields.price.optional(),
    discountPercent: courseFields.discountPercent.optional(),
    categoryId: courseFields.categoryId.optional(),
    trainerId: courseFields.trainerId,
    isPublished: courseFields.isPublished,
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required");

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
