import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().default("onboarding@resend.dev"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  PAYMENT_BANK_NAME: z.string().trim().max(100).optional(),
  PAYMENT_BANK_ACCOUNT_NAME: z.string().trim().max(150).optional(),
  PAYMENT_BANK_ACCOUNT_NUMBER: z.string().trim().max(100).optional(),
  PAYMENT_INSTAPAY_HANDLE: z.string().trim().max(100).optional(),
  PAYMENT_VODAFONE_CASH_NUMBER: z.string().trim().max(50).optional(),
});

export const env = envSchema.parse(process.env);

const cloudinarySettings = [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET];
if (cloudinarySettings.some(Boolean) && cloudinarySettings.some((value) => !value)) {
  throw new Error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured together");
}
