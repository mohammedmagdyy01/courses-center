import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../../config/env.js";

export const ACCESS_TOKEN_COOKIE = "accessToken";

export type AccessTokenPayload = {
  sub: string;
  role: UserRole;
  tokenVersion?: number;
};

export function createAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "1d" });
}
