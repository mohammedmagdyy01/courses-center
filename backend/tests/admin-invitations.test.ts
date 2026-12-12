import assert from "node:assert/strict";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { test } from "node:test";
import { AppError } from "../src/utils/app-error.js";
import { AdminInvitationsRepository } from "../src/modules/admin-invitations/admin-invitations.repository.js";
import { AdminInvitationsService } from "../src/modules/admin-invitations/admin-invitations.service.js";
import { AcceptAdminInvitationDto } from "../src/modules/admin-invitations/dto/accept-admin-invitation.dto.js";
import { CreateAdminInvitationDto } from "../src/modules/admin-invitations/dto/create-admin-invitation.dto.js";
import { EmailService } from "../src/modules/email/email.service.js";
import type { EmailMessage } from "../src/modules/email/email-provider.js";
import { UserRole } from "@prisma/client";

test("normalizes admin invitation email addresses", () => {
  const result = plainToInstance(CreateAdminInvitationDto, { email: "  NEW.ADMIN@EXAMPLE.COM " });

  assert.equal(result.email, "new.admin@example.com");
  assert.equal(validateSync(result).length, 0);
});

test("requires a strong password and profile name when accepting an admin invitation", () => {
  const valid = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(64),
    name: "New Admin",
    password: "AdminPass123!",
  });
  const invalid = plainToInstance(AcceptAdminInvitationDto, {
    token: "short-token",
    name: "A",
    password: "weak",
  });
  const maximumLengthToken = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(128),
    name: "New Admin",
    password: "AdminPass123!",
  });
  const oversizedToken = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(129),
    name: "New Admin",
    password: "AdminPass123!",
  });

  assert.equal(validateSync(valid).length, 0);
  assert.ok(validateSync(invalid).length > 0);
  assert.equal(validateSync(maximumLengthToken).length, 0);
  assert.ok(validateSync(oversizedToken).some((error) =>
    error.property === "token" && error.constraints && "maxLength" in error.constraints,
  ));
});

test("revokes an admin invitation and returns 502 when email delivery fails", async () => {
  let createdTokenHash = "";
  let revokedTokenHash = "";
  let sentMessage: EmailMessage | undefined;
  const repository = {
    findUserByEmail: async () => null,
    upsertInvitation: async (data: {
      email: string;
      tokenHash: string;
      expiresAt: Date;
      invitedById: string;
    }) => {
      createdTokenHash = data.tokenHash;
      return { id: "invitation-1", ...data };
    },
    revokeInvitation: async (tokenHash: string) => {
      revokedTokenHash = tokenHash;
      return { count: 1 };
    },
  } as unknown as AdminInvitationsRepository;
  const emailService = new EmailService({
    send: async (message) => {
      sentMessage = message;
      throw new Error("Email provider rejected admin_invitation email (422)");
    },
  });
  const service = new AdminInvitationsService(repository, emailService);
  const originalConsoleError = console.error;
  const logEntries: string[] = [];
  console.error = (...values: unknown[]) => logEntries.push(values.join(" "));

  try {
    await assert.rejects(
      service.invite({ email: "new.admin@example.test" }, "admin-user-1"),
      (error: unknown) => error instanceof AppError &&
        error.statusCode === 502 &&
        error.message === "ADMIN_INVITATION_EMAIL_FAILED",
    );
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(revokedTokenHash, createdTokenHash);
  assert.equal(sentMessage?.type, "admin_invitation");
  assert.doesNotMatch(logEntries.join("\n"), /new\.admin@example\.test|token=[\da-f]{64}/);
});

test("accepting an invitation for an existing user increments their token version", async () => {
  let updateData: Record<string, unknown> | undefined;
  const existingUser = {
    id: "existing-user",
    email: "existing.user@example.test",
    role: UserRole.USER,
    isActive: true,
    accessTokenVersion: 4,
  };
  const transaction = {
    adminInvitation: {
      findUnique: async () => ({
        id: "invitation-1",
        email: existingUser.email,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      }),
      updateMany: async () => ({ count: 1 }),
    },
    user: {
      findUnique: async () => existingUser,
      update: async ({ data }: { data: Record<string, unknown> }) => {
        updateData = data;
        return { ...existingUser, ...data, accessTokenVersion: 5 };
      },
    },
  };
  const repository = new AdminInvitationsRepository({
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as never);

  await repository.acceptInvitation("hashed-invitation-token", "Existing User", "new-password-hash");

  assert.deepEqual(updateData?.accessTokenVersion, { increment: 1 });
});
