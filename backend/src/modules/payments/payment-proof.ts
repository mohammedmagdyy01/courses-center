import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

const paymentProofIssuer = "courses-center";
const paymentProofAudience = "payment-proof";

export function createPaymentProofToken(userId: string, proofUrl: string): string {
  return jwt.sign(
    { purpose: "payment-proof", userId, proofUrl },
    env.JWT_SECRET,
    {
      audience: paymentProofAudience,
      expiresIn: "1h",
      issuer: paymentProofIssuer,
      jwtid: randomUUID(),
    },
  );
}

export function readPaymentProofToken(userId: string, token: string): { proofUrl: string; tokenId: string } {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      audience: paymentProofAudience,
      issuer: paymentProofIssuer,
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(400, "Payment proof is invalid or expired");
    }
    throw error;
  }

  if (
    typeof payload === "string" ||
    payload.purpose !== "payment-proof" ||
    payload.userId !== userId ||
    typeof payload.proofUrl !== "string" ||
    typeof payload.exp !== "number" ||
    (payload.jti !== undefined && (typeof payload.jti !== "string" || payload.jti.length === 0))
  ) {
    throw new AppError(400, "Payment proof is invalid or expired");
  }

  const tokenId = payload.jti ?? createHash("sha256").update(token).digest("hex");
  return { proofUrl: payload.proofUrl, tokenId };
}
