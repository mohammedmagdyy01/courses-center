import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AppError } from "../src/utils/app-error.js";

test("concurrent password reset attempts consume one reset token only", async () => {
  let resetTokenUsed = false;
  let passwordHash = "old-password";
  const now = new Date("2026-12-07T00:00:00.000Z");
  const resetToken = {
    id: "reset-1",
    userId: "user-1",
    tokenHash: "hashed-token",
    expiresAt: new Date("2026-12-07T00:30:00.000Z"),
    usedAt: null as Date | null,
    user: { id: "user-1", isActive: true },
  };

  const transaction = {
    passwordResetToken: {
      findUnique: async () => resetTokenUsed ? { ...resetToken, usedAt: now } : resetToken,
      updateMany: async ({ data }: { data: { usedAt: Date } }) => {
        if (resetTokenUsed) return { count: 0 };
        resetTokenUsed = true;
        resetToken.usedAt = data.usedAt;
        return { count: 1 };
      },
      deleteMany: async () => ({ count: 1 }),
    },
    user: {
      update: async ({ data }: { data: { passwordHash: string; mustChangePassword: boolean } }) => {
        passwordHash = data.passwordHash;
        return { id: "user-1", passwordHash, mustChangePassword: false };
      },
    },
  };
  const database = {
    $transaction: async (
      callback: (tx: typeof transaction) => Promise<unknown>,
      options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) => {
      assert.equal(options?.isolationLevel, Prisma.TransactionIsolationLevel.Serializable);
      return callback(transaction);
    },
  };
  const repository = new AuthRepository(database as unknown as PrismaClient);

  const results = await Promise.allSettled([
    repository.consumePasswordResetToken("hashed-token", "new-password", now),
    repository.consumePasswordResetToken("hashed-token", "concurrent-password", now),
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(passwordHash, "new-password");
  const rejected = results.find((result) => result.status === "rejected");
  assert.ok(rejected && rejected.status === "rejected");
  assert.ok(rejected.reason instanceof AppError);
  assert.equal(rejected.reason.statusCode, 400);
});

test("changing a password invalidates existing reset tokens in the same transaction", async () => {
  const calls: unknown[] = [];
  const updatedUser = { id: "user-1", passwordHash: "new-password" } as never;
  const transaction = {
    user: {
      update: async (args: unknown) => {
        calls.push(["user.update", args]);
        return updatedUser;
      },
    },
    passwordResetToken: {
      deleteMany: async (args: unknown) => {
        calls.push(["passwordResetToken.deleteMany", args]);
        return { count: 2 };
      },
    },
  };
  const database = {
    $transaction: async (
      operation: (tx: typeof transaction) => Promise<unknown>,
      options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) => {
      assert.equal(options?.isolationLevel, Prisma.TransactionIsolationLevel.Serializable);
      return operation(transaction);
    },
  } as unknown as PrismaClient;
  const repository = new AuthRepository(database);

  const result = await repository.updatePassword("user-1", "new-password");

  assert.equal(result, updatedUser);
  assert.deepEqual(calls, [
    ["user.update", {
      where: { id: "user-1" },
      data: {
        passwordHash: "new-password",
        mustChangePassword: false,
        accessTokenVersion: { increment: 1 },
      },
    }],
    ["passwordResetToken.deleteMany", { where: { userId: "user-1" } }],
  ]);
});
