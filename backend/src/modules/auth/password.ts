import bcrypt from "bcryptjs";
import { z } from "zod";

const passwordRounds = 12;

export const strongPasswordSchema = z
  .string()
  .min(8)
  .max(72)
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).+$/,
    "Password must contain lowercase, uppercase, number, and special character",
  );

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, passwordRounds);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
