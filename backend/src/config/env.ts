import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const cloudinaryKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().optional(),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  REQUIRE_EMAIL_VERIFICATION: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().default("onboarding@resend.dev"),
  CLOUDINARY_CLOUD_NAME: z.string().trim().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().trim().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().trim().min(1).optional(),
  PAYMENT_BANK_NAME: z.string().trim().max(100).optional(),
  PAYMENT_BANK_ACCOUNT_NAME: z.string().trim().max(150).optional(),
  PAYMENT_BANK_ACCOUNT_NUMBER: z.string().trim().max(100).optional(),
  PAYMENT_INSTAPAY_HANDLE: z.string().trim().max(100).optional(),
  PAYMENT_VODAFONE_CASH_NUMBER: z.string().trim().max(50).optional(),
}).superRefine((values, context) => {
  const configuredCloudinaryKeys = cloudinaryKeys.filter((key) => Boolean(values[key])).length;
  if (configuredCloudinaryKeys > 0 && configuredCloudinaryKeys < cloudinaryKeys.length) {
    context.addIssue({
      code: "custom",
      path: ["CLOUDINARY_API_KEY"],
      message: "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured together",
    });
  }

  if (values.NODE_ENV === "production") {
    if (!values.FRONTEND_URL) {
      context.addIssue({
        code: "custom",
        path: ["FRONTEND_URL"],
        message: "FRONTEND_URL is required in production",
      });
    } else if (URL.canParse(values.FRONTEND_URL)) {
      const frontendUrl = new URL(values.FRONTEND_URL);
      const hostname = frontendUrl.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
      const isLocalhost =
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname === "::1" ||
        hostname === "0.0.0.0" ||
        /^127(?:\.\d{1,3}){3}$/.test(hostname);

      if (frontendUrl.protocol !== "https:") {
        context.addIssue({
          code: "custom",
          path: ["FRONTEND_URL"],
          message: "FRONTEND_URL must use HTTPS in production",
        });
      } else if (isLocalhost) {
        context.addIssue({
          code: "custom",
          path: ["FRONTEND_URL"],
          message: "FRONTEND_URL must not point to localhost in production",
        });
      }
    }

    if (values.REQUIRE_EMAIL_VERIFICATION && !values.RESEND_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY is required in production",
      });
    }

    if (values.RESEND_API_KEY && values.EMAIL_FROM.toLowerCase().endsWith("@resend.dev")) {
      context.addIssue({
        code: "custom",
        path: ["EMAIL_FROM"],
        message: "EMAIL_FROM must use a verified sender address in production",
      });
    }

    if (configuredCloudinaryKeys === 0) {
      context.addIssue({
        code: "custom",
        path: ["CLOUDINARY_CLOUD_NAME"],
        message: "Cloudinary credentials are required in production for video and payment-proof storage",
      });
    }
  }
});

export function parseEnv(input: NodeJS.ProcessEnv = process.env) {
  const values = envSchema.parse(input);
  return {
    ...values,
    FRONTEND_URL: values.FRONTEND_URL ?? "http://localhost:3000",
  };
}

export const env = parseEnv();
