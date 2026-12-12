import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

const tokenVersion = "pp2";
const tokenLifetimeSeconds = 60 * 60;

export function fingerprintPaymentProof(file: Buffer): string {
  return createHash("sha256").update(file).digest("hex");
}

export function createPaymentProofToken(
  userId: string,
  proofUrl: string,
  proofFingerprint: string,
  proofPublicId?: string,
): string {
  const payload = Buffer.from(JSON.stringify({
    purpose: "payment-proof",
    userId,
    proofUrl,
    proofFingerprint,
    ...(proofPublicId ? { proofPublicId } : {}),
    tokenId: randomUUID(),
    expiresAt: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds,
  }));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  cipher.setAAD(Buffer.from(tokenVersion));
  const ciphertext = Buffer.concat([cipher.update(payload), cipher.final()]);

  return [
    tokenVersion,
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function readPaymentProofToken(
  userId: string,
  token: string,
): { proofUrl: string; proofFingerprint: string; proofPublicId: string | null; tokenId: string } {
  const parts = token.split(".");
  if (
    parts.length !== 4 ||
    parts[0] !== tokenVersion ||
    !parts[1] ||
    !parts[2] ||
    !parts[3]
  ) {
    throw invalidProof();
  }

  const iv = Buffer.from(parts[1], "base64url");
  const authTag = Buffer.from(parts[2], "base64url");
  const ciphertext = Buffer.from(parts[3], "base64url");
  if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw invalidProof();
  }

  let plaintext: Buffer;
  try {
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAAD(Buffer.from(tokenVersion));
    decipher.setAuthTag(authTag);
    plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw invalidProof();
  }

  let payload: unknown;
  try {
    payload = JSON.parse(plaintext.toString("utf8"));
  } catch {
    throw invalidProof();
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("purpose" in payload) ||
    payload.purpose !== "payment-proof" ||
    !("userId" in payload) ||
    payload.userId !== userId ||
    !("proofUrl" in payload) ||
    typeof payload.proofUrl !== "string" ||
    ("proofPublicId" in payload &&
      (typeof payload.proofPublicId !== "string" || payload.proofPublicId.length === 0)) ||
    !("proofFingerprint" in payload) ||
    typeof payload.proofFingerprint !== "string" ||
    !/^[a-f\d]{64}$/u.test(payload.proofFingerprint) ||
    !("tokenId" in payload) ||
    typeof payload.tokenId !== "string" ||
    payload.tokenId.length === 0 ||
    !("expiresAt" in payload) ||
    typeof payload.expiresAt !== "number" ||
    payload.expiresAt <= Math.floor(Date.now() / 1000)
  ) {
    throw invalidProof();
  }

  return {
    proofUrl: payload.proofUrl,
    proofFingerprint: payload.proofFingerprint,
    proofPublicId: "proofPublicId" in payload && typeof payload.proofPublicId === "string"
      ? payload.proofPublicId
      : null,
    tokenId: payload.tokenId,
  };
}

function getEncryptionKey(): Buffer {
  return createHash("sha256")
    .update("courses-center:payment-proof-token:v2:")
    .update(env.JWT_SECRET)
    .digest();
}

function invalidProof(): AppError {
  return new AppError(400, "Payment proof is invalid or expired; upload it again");
}
