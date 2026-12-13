import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { User } from "@prisma/client";
import type { EmailMessage } from "../src/modules/email/email-provider.js";
import { EmailService } from "../src/modules/email/email.service.js";
import { AppError } from "../src/utils/app-error.js";
import { hashPassword } from "../src/modules/auth/password.js";

test("registration succeeds without verification when verification is disabled", async () => {
  let createCalls = 0;
  let codeCalls = 0;
  let emailCalls = 0;
  const repository = {
    findByEmail: async () => null,
    createUser: async (data: unknown) => {
      createCalls += 1;
      return {
        id: "user-1",
        email: "learner@example.test",
        emailVerified: false,
        ...(data as object),
      } as User;
    },
    createEmailVerificationCode: async () => {
      codeCalls += 1;
    },
  } as unknown as AuthRepository;
  const emailService = new EmailService({
    send: async () => {
      emailCalls += 1;
      throw new Error("should not send verification email");
    },
  });
  const service = new AuthService(repository, emailService, false);

  const result = await service.register({
    name: "Learner",
    email: "learner@example.test",
    password: "DistinctPassword1!",
  });

  assert.equal(createCalls, 1);
  assert.equal(codeCalls, 0);
  assert.equal(emailCalls, 0);
  assert.deepEqual(result, {
    email: "learner@example.test",
    emailVerificationRequired: false,
  });
});

test("registration with verification enabled preserves code creation and delivery failure behavior", async () => {
  let codeCalls = 0;
  const repository = {
    findByEmail: async () => null,
    createUser: async () => ({
      id: "user-1",
      email: "learner@example.test",
      emailVerified: false,
    } as User),
    createEmailVerificationCode: async () => {
      codeCalls += 1;
    },
  } as unknown as AuthRepository;
  const emailService = new EmailService({
    send: async () => {
      throw new Error("provider unavailable");
    },
  });
  const service = new AuthService(repository, emailService, true);

  await assert.rejects(
    service.register({
      name: "Learner",
      email: "learner@example.test",
      password: "DistinctPassword1!",
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 502 &&
      error.message.includes("Account was created"),
  );
  assert.equal(codeCalls, 1);
});

test("login behavior follows the verification requirement", async () => {
  const passwordHash = await hashPassword("DistinctPassword1!");
  const unverifiedUser = {
    id: "user-1",
    name: "Learner",
    email: "learner@example.test",
    passwordHash,
    role: "USER",
    isActive: true,
    emailVerified: false,
    mustChangePassword: false,
    accessTokenVersion: 0,
  } as unknown as User;
  const repository = {
    findByEmail: async () => unverifiedUser,
  } as unknown as AuthRepository;
  const emailService = new EmailService({ send: async () => undefined });

  const disabledService = new AuthService(repository, emailService, false);
  const disabledResult = await disabledService.login({
    email: unverifiedUser.email,
    password: "DistinctPassword1!",
  });
  assert.equal(disabledResult.user.emailVerified, false);

  const enabledService = new AuthService(repository, emailService, true);
  await assert.rejects(
    enabledService.login({
      email: unverifiedUser.email,
      password: "DistinctPassword1!",
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 403,
  );
});

test("verification resend is enumeration-safe and replaces the old code", async () => {
  const replacementCalls: unknown[] = [];
  const sentMessages: EmailMessage[] = [];
  const user = {
    id: "user-1",
    email: "learner@example.test",
    isActive: true,
    emailVerified: false,
  } as User;
  const repository = {
    findByEmail: async (email: string) => email === user.email ? user : null,
    replaceEmailVerificationCode: async (data: unknown) => {
      replacementCalls.push(data);
    },
  } as unknown as AuthRepository;
  const emailService = new EmailService({
    send: async (message) => {
      sentMessages.push(message);
    },
  });
  const service = new AuthService(repository, emailService);

  await service.resendEmailVerification({ email: user.email });
  await service.resendEmailVerification({ email: "unknown@example.test" });

  assert.equal(replacementCalls.length, 1);
  assert.equal(typeof (replacementCalls[0] as { codeHash: string }).codeHash, "string");
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].type, "email_verification");
});

test("verification resend reports provider failure after replacing the code", async () => {
  let replacementCount = 0;
  let sentMessage: EmailMessage | undefined;
  const user = {
    id: "user-1",
    email: "learner@example.test",
    isActive: true,
    emailVerified: false,
  } as User;
  const repository = {
    findByEmail: async () => user,
    replaceEmailVerificationCode: async () => {
      replacementCount += 1;
    },
  } as unknown as AuthRepository;
  const service = new AuthService(repository, new EmailService({
    send: async (message) => {
      sentMessage = message;
      throw new Error("Email provider rejected email_verification email (422)");
    },
  }));
  const originalConsoleError = console.error;
  const logEntries: string[] = [];
  console.error = (...values: unknown[]) => logEntries.push(values.join(" "));

  try {
    await assert.rejects(
      service.resendEmailVerification({ email: user.email }),
      (error: unknown) => error instanceof AppError &&
        error.statusCode === 502 &&
        error.message === "Verification email could not be sent. Please try again.",
    );
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(replacementCount, 1);
  assert.equal(sentMessage?.type, "email_verification");
  assert.equal(logEntries.length, 1);
  assert.doesNotMatch(logEntries.join("\n"), /learner@example\.test|verification code is \d{6}/);
});
