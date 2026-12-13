import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import cookieParser from "cookie-parser";
import jwt, { type JwtPayload } from "jsonwebtoken";
import supertest from "supertest";
import type { CorsOptions } from "cors";
import { UserRole, type User } from "@prisma/client";
import type { Response } from "express";
import type { AuthService } from "../src/modules/auth/auth.service.js";
import type { EmailMessage, EmailProvider } from "../src/modules/email/email-provider.js";

const testJwtSecret = "nest-auth-endpoints-test-secret-only-32-chars";
const testUserId = "nest-auth-test-user";
const loopbackIp = "127.0.0.1";
const testFrontendOrigin = "http://localhost:3000";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/nest_auth_unit_test";
process.env.JWT_SECRET = testJwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "nest-auth-tests@example.test";
process.env.FRONTEND_URL = testFrontendOrigin;

const { Module } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { env } = await import("../src/config/env.js");
const { ACCESS_TOKEN_COOKIE, createAccessToken } = await import("../src/modules/auth/token.js");
const { AuthModule } = await import("../src/modules/auth/auth.module.js");
const { EMAIL_PROVIDER } = await import("../src/modules/email/email-provider.js");
const { HttpExceptionFilter } = await import("../src/common/filters/http-exception.filter.js");
const { PrismaService } = await import("../src/infrastructure/prisma/prisma.service.js");
const { authRateLimit, passwordResetRateLimit } = await import("../src/common/middleware/rate-limit.js");

type VerificationRecord = {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  attempts: number;
  createdAt: Date;
};

type ResetRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
};

let currentUser: User | null = null;
let verificationRecord: VerificationRecord | null = null;
let resetRecord: ResetRecord | null = null;
let emailMessages: EmailMessage[] = [];
let emailResponseStatus = 200;
let databaseFailure: Error | null = null;

const originalEnvironment = {
  resendApiKey: env.RESEND_API_KEY,
  emailFrom: env.EMAIL_FROM,
  frontendUrl: env.FRONTEND_URL,
};

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date();
  return {
    id: testUserId,
    name: "Test User",
    email: "user@example.test",
    passwordHash: "unused-test-password-hash",
    role: UserRole.USER,
    isActive: true,
    mustChangePassword: false,
    accessTokenVersion: 0,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function throwDatabaseFailure(): void {
  if (databaseFailure) throw databaseFailure;
}

const fakeUserDelegate = {
  findUnique: async (args: { where: { id?: string; email?: string } }): Promise<User | null> => {
    throwDatabaseFailure();
    if (!currentUser) return null;
    if (args.where.id && args.where.id !== currentUser.id) return null;
    if (args.where.email && args.where.email !== currentUser.email) return null;
    return currentUser;
  },
  create: async (args: {
    data: Pick<User, "name" | "email" | "passwordHash"> &
      Partial<Pick<User, "mustChangePassword" | "role" | "emailVerified">>;
  }): Promise<User> => {
    throwDatabaseFailure();
    currentUser = makeUser(args.data);
    return currentUser;
  },
  update: async (args: {
    where: { id: string };
    data: Partial<User> & { accessTokenVersion?: number | { increment: number } };
  }): Promise<User> => {
    throwDatabaseFailure();
    if (!currentUser || currentUser.id !== args.where.id) throw new Error("Test user not found");
    const accessTokenVersionUpdate = args.data.accessTokenVersion as
      | number
      | { increment: number }
      | undefined;
    const accessTokenVersion = typeof accessTokenVersionUpdate === "object"
      ? currentUser.accessTokenVersion + accessTokenVersionUpdate.increment
      : accessTokenVersionUpdate ?? currentUser.accessTokenVersion;
    currentUser = {
      ...currentUser,
      ...args.data,
      accessTokenVersion,
      updatedAt: new Date(),
    } as User;
    return currentUser;
  },
};

const fakeVerificationDelegate = {
  create: async (args: {
    data: Pick<VerificationRecord, "userId" | "codeHash" | "expiresAt">;
  }): Promise<VerificationRecord> => {
    verificationRecord = {
      id: "test-verification-code",
      ...args.data,
      usedAt: null,
      attempts: 0,
      createdAt: new Date(),
    };
    return verificationRecord;
  },
  findFirst: async (args: {
    where: { userId: string; usedAt: null };
  }): Promise<VerificationRecord | null> => (
    verificationRecord?.userId === args.where.userId && verificationRecord.usedAt === null
      ? verificationRecord
      : null
  ),
  update: async (args: {
    where: { id: string };
    data: { attempts?: { increment: number } };
  }): Promise<VerificationRecord> => {
    if (!verificationRecord || verificationRecord.id !== args.where.id) throw new Error("Test code not found");
    if (args.data.attempts) verificationRecord.attempts += args.data.attempts.increment;
    return verificationRecord;
  },
  deleteMany: async (args: { where: { userId: string } }): Promise<{ count: number }> => {
    if (verificationRecord?.userId === args.where.userId) {
      verificationRecord = null;
      return { count: 1 };
    }
    return { count: 0 };
  },
};

const fakeResetTokenDelegate = {
  create: async (args: {
    data: Pick<ResetRecord, "userId" | "tokenHash" | "expiresAt">;
  }): Promise<ResetRecord> => {
    resetRecord = {
      id: "test-reset-token",
      ...args.data,
      usedAt: null,
      createdAt: new Date(),
    };
    return resetRecord;
  },
  findUnique: async (args: {
    where: { tokenHash: string };
  }): Promise<(ResetRecord & { user: User }) | null> => (
    resetRecord?.tokenHash === args.where.tokenHash && currentUser
      ? { ...resetRecord, user: currentUser }
      : null
  ),
  update: async (args: { where: { id: string }; data: { usedAt: Date } }): Promise<ResetRecord> => {
    if (!resetRecord || resetRecord.id !== args.where.id) throw new Error("Test reset token not found");
    resetRecord.usedAt = args.data.usedAt;
    return resetRecord;
  },
  updateMany: async (args: {
    where: { id: string; usedAt: null; expiresAt: { gt: Date } };
    data: { usedAt: Date };
  }): Promise<{ count: number }> => {
    if (
      !resetRecord ||
      resetRecord.id !== args.where.id ||
      resetRecord.usedAt !== null ||
      resetRecord.expiresAt <= args.where.expiresAt.gt
    ) {
      return { count: 0 };
    }
    resetRecord.usedAt = args.data.usedAt;
    return { count: 1 };
  },
  deleteMany: async (args: { where: { userId: string } }): Promise<{ count: number }> => {
    if (resetRecord?.userId === args.where.userId) {
      resetRecord = null;
      return { count: 1 };
    }
    return { count: 0 };
  },
};

const fakeDelegates = {
  user: fakeUserDelegate,
  emailVerificationCode: fakeVerificationDelegate,
  passwordResetToken: fakeResetTokenDelegate,
};

class NestAuthTestModule {}
Module({
  imports: [AuthModule],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})(NestAuthTestModule);

const app = await NestFactory.create(NestAuthTestModule, { logger: false });
const emailProvider = app.get<EmailProvider>(EMAIL_PROVIDER);
const frontendOriginPolicy: NonNullable<CorsOptions["origin"]> = (requestOrigin, callback) => {
  if (!requestOrigin || requestOrigin === testFrontendOrigin) {
    callback(null, true);
    return;
  }

  callback(null, false);
};
app.enableCors({
  origin: frontendOriginPolicy,
  credentials: true,
});
const prisma = app.get(PrismaService);
for (const method of ["$connect", "$disconnect"]) {
  Object.defineProperty(prisma, method, {
    configurable: true,
    value: async () => undefined,
  });
}
for (const [name, delegate] of Object.entries(fakeDelegates)) {
  Object.defineProperty(prisma, name, { configurable: true, value: delegate });
}
Object.defineProperty(prisma, "$transaction", {
  configurable: true,
  value: async (callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma),
});
app.use(cookieParser());
app.useGlobalPipes((await import("../src/common/validation/validation.pipe.js")).createGlobalValidationPipe());

let baseUrl = "";
let client: ReturnType<typeof supertest>;

before(async () => {
  emailProvider.send = async (message) => {
    emailMessages.push(message);
    if (emailResponseStatus < 200 || emailResponseStatus >= 300) {
      throw new Error(`Email provider rejected ${message.type} email (${emailResponseStatus})`);
    }
  };
  env.RESEND_API_KEY = "test-resend-key";
  env.EMAIL_FROM = "nest-auth-tests@example.test";
  env.FRONTEND_URL = testFrontendOrigin;
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Test HTTP server did not bind to a TCP port");
  baseUrl = `http://127.0.0.1:${address.port}`;
  client = supertest(baseUrl);
});

after(async () => {
  authRateLimit.resetKey(loopbackIp);
  passwordResetRateLimit.resetKey(loopbackIp);
  await app.close();
  env.RESEND_API_KEY = originalEnvironment.resendApiKey;
  env.EMAIL_FROM = originalEnvironment.emailFrom;
  env.FRONTEND_URL = originalEnvironment.frontendUrl;
});

beforeEach(() => {
  currentUser = null;
  verificationRecord = null;
  resetRecord = null;
  emailMessages = [];
  emailResponseStatus = 200;
  databaseFailure = null;
  authRateLimit.resetKey(loopbackIp);
  passwordResetRateLimit.resetKey(loopbackIp);
});

function postAuth(path: string, body: object) {
  return client.post(`/api/auth/${path}`).send(body);
}

function makeAccessToken(user: User = makeUser()): string {
  return createAccessToken({ sub: user.id, role: user.role });
}

function getCookieHeader(response: { headers: Record<string, string | string[] | undefined> }): string {
  const setCookie = response.headers["set-cookie"];
  assert.ok(setCookie);
  return Array.isArray(setCookie) ? setCookie[0] : setCookie;
}

test("POST /register normalizes fields and creates a pending account", async () => {
  const response = await postAuth("register", {
    name: "  New User  ",
    email: " New.User@Example.Test ",
    password: "StrongPass1!",
  });

  assert.equal(response.status, 201);
  assert.deepEqual(response.body, {
    email: "new.user@example.test",
    emailVerificationRequired: true,
  });
  assert.equal(currentUser?.name, "New User");
  assert.equal(currentUser?.email, "new.user@example.test");
  assert.equal(currentUser?.emailVerified, false);
  assert.equal(currentUser?.mustChangePassword, false);
  assert.notEqual(currentUser?.passwordHash, "StrongPass1!");
  assert.equal(verificationRecord?.attempts, 0);
  assert.equal(emailMessages.length, 1);
  assert.match(emailMessages[0].text, /verification code is \d{6}/);
  assert.equal(response.headers["set-cookie"], undefined);
});

test("POST /register returns 409 when the email is already registered", async () => {
  currentUser = makeUser();

  const response = await postAuth("register", {
    name: "Another User",
    email: currentUser.email,
    password: "StrongPass1!",
  });

  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { message: "Email is already registered" });
});

test("registration DTO validation returns a Nest JSON 400 for invalid values", async () => {
  const invalid = await postAuth("register", {
    name: "A",
    email: "invalid",
    password: "weak",
  });

  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.message, "Validation failed");
  assert.ok(Array.isArray(invalid.body.issues));
  assert.equal(currentUser, null);
});

test("registration rejects unknown properties with the standard validation response", async () => {
  const invalid = await postAuth("register", {
    name: "New User",
    email: "new@example.test",
    password: "StrongPass1!",
    ignored: "not accepted",
  });

  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.message, "Validation failed");
  assert.ok(invalid.body.issues.some((issue: { path: string[] }) => issue.path.includes("ignored")));
  assert.equal(currentUser, null);
});

test("email, verification-code, reset-token, and password DTOs validate their existing constraints", async () => {
  const invalidForgot = await postAuth("forgot-password", { email: "not-an-email" });
  assert.equal(invalidForgot.status, 400);
  assert.equal(invalidForgot.body.message, "Validation failed");

  const invalidCode = await postAuth("verify-email", {
    email: "user@example.test",
    code: "12345",
  });
  assert.equal(invalidCode.status, 400);

  const invalidReset = await postAuth("reset-password", {
    token: "short",
    newPassword: "weak",
  });
  assert.equal(invalidReset.status, 400);
  assert.equal(invalidReset.body.message, "Validation failed");
});

test("registration email delivery failure preserves created account and verification state", async () => {
  emailResponseStatus = 422;
  const response = await postAuth("register", {
    name: "Pending User",
    email: "pending@example.test",
    password: "StrongPass1!",
  });

  assert.equal(response.status, 502);
  assert.deepEqual(response.body, {
    message: "Account was created, but the verification email could not be sent. Request a new code.",
  });
  assert.equal(currentUser?.email, "pending@example.test");
  assert.ok(verificationRecord);
});

test("POST /login issues the existing accessToken cookie and returns only the public user", async () => {
  const { hashPassword } = await import("../src/modules/auth/password.js");
  currentUser = makeUser({ passwordHash: await hashPassword("StrongPass1!") });

  const response = await postAuth("login", {
    email: " USER@EXAMPLE.TEST ",
    password: "StrongPass1!",
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, currentUser.id);
  assert.equal(response.body.user.email, currentUser.email);
  assert.equal(response.body.user.passwordHash, undefined);
  const cookie = getCookieHeader(response);
  assert.match(cookie, new RegExp(`^${ACCESS_TOKEN_COOKIE}=`));
  assert.match(cookie, /;\s*HttpOnly/i);
  assert.match(cookie, /;\s*SameSite=Lax/i);
  assert.match(cookie, /;\s*Max-Age=86400/i);
  assert.doesNotMatch(cookie, /;\s*Secure/i);
  assert.equal(response.body.accessToken, undefined);
  const token = cookie.slice(`${ACCESS_TOKEN_COOKIE}=`.length).split(";")[0];
  const payload = jwt.verify(token, testJwtSecret) as JwtPayload;
  assert.equal(payload.sub, currentUser.id);
  assert.equal(payload.role, currentUser.role);
  assert.equal(payload.exp! - payload.iat!, 86400);
});

test("login preserves invalid credentials, unverified-account, and database-failure outcomes", async () => {
  currentUser = makeUser();
  let response = await postAuth("login", {
    email: currentUser.email,
    password: "WrongPass1!",
  });
  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { message: "Invalid email or password" });

  const { hashPassword } = await import("../src/modules/auth/password.js");
  currentUser = makeUser({
    passwordHash: await hashPassword("StrongPass1!"),
    isActive: false,
  });
  response = await postAuth("login", {
    email: currentUser.email,
    password: "StrongPass1!",
  });
  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { message: "Invalid email or password" });

  currentUser = makeUser({
    passwordHash: await hashPassword("StrongPass1!"),
    emailVerified: false,
  });
  response = await postAuth("login", {
    email: currentUser.email,
    password: "StrongPass1!",
  });
  assert.equal(response.status, 403);
  assert.deepEqual(response.body, { message: "Please verify your email before signing in" });

  databaseFailure = new Error("test database failure");
  response = await postAuth("login", {
    email: currentUser.email,
    password: "StrongPass1!",
  });
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { message: "Internal server error" });
});

test("POST /verify-email tracks bad attempts and issues a cookie after verification", async () => {
  currentUser = makeUser({ emailVerified: false });
  const code = "482631";
  verificationRecord = {
    id: "test-verification-code",
    userId: currentUser.id,
    codeHash: createHash("sha256").update(code).digest("hex"),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };

  const wrongCode = await postAuth("verify-email", { email: currentUser.email, code: "000000" });
  assert.equal(wrongCode.status, 400);
  assert.deepEqual(wrongCode.body, { message: "This verification code is invalid or expired" });
  assert.equal(verificationRecord?.attempts, 1);

  const verified = await postAuth("verify-email", { email: currentUser.email, code });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.user.emailVerified, true);
  assert.match(getCookieHeader(verified), /^accessToken=/);
  assert.equal(verificationRecord, null);
});

test("verification rejects expired and exhausted codes", async () => {
  currentUser = makeUser({ emailVerified: false });
  verificationRecord = {
    id: "test-verification-code",
    userId: currentUser.id,
    codeHash: createHash("sha256").update("482631").digest("hex"),
    expiresAt: new Date(Date.now() - 1),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };

  const expired = await postAuth("verify-email", { email: currentUser.email, code: "482631" });
  assert.equal(expired.status, 400);

  verificationRecord = {
    ...verificationRecord,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    attempts: 5,
  };
  const exhausted = await postAuth("verify-email", { email: currentUser.email, code: "482631" });
  assert.equal(exhausted.status, 400);
});

test("POST /forgot-password is enumeration-safe and emails a reset link only for active accounts", async () => {
  const unknownAccount = await postAuth("forgot-password", { email: "missing@example.test" });
  assert.equal(unknownAccount.status, 200);
  assert.deepEqual(unknownAccount.body, {
    message: "If the email exists, a password reset link has been sent",
  });
  assert.equal(emailMessages.length, 0);

  currentUser = makeUser();
  const knownAccount = await postAuth("forgot-password", { email: currentUser.email });
  assert.equal(knownAccount.status, 200);
  assert.deepEqual(knownAccount.body, unknownAccount.body);
  assert.equal(emailMessages.length, 1);
  assert.ok(resetRecord);
  assert.match(emailMessages[0].text, /reset-password\?token=[\da-f]{64}/);

  emailResponseStatus = 422;
  const failedDelivery = await postAuth("forgot-password", { email: currentUser.email });
  assert.equal(failedDelivery.status, 502);
  assert.deepEqual(failedDelivery.body, { message: "Password reset email could not be sent" });
  assert.equal(resetRecord, null);
});

test("POST /reset-password consumes a valid token and returns no secret fields", async () => {
  currentUser = makeUser();
  const token = "test-reset-token-value-0123456789";
  resetRecord = {
    id: "test-reset-token",
    userId: currentUser.id,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    usedAt: null,
    createdAt: new Date(),
  };

  const response = await postAuth("reset-password", {
    token,
    newPassword: "AnotherStrong1!",
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, currentUser.id);
  assert.equal(response.body.user.passwordHash, undefined);
  assert.equal(response.headers["set-cookie"], undefined);
  const { verifyPassword } = await import("../src/modules/auth/password.js");
  assert.equal(await verifyPassword("AnotherStrong1!", currentUser.passwordHash), true);
  assert.ok(resetRecord === null);

  const invalid = await postAuth("reset-password", {
    token: "x".repeat(32),
    newPassword: "AnotherStrong1!",
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(invalid.body, { message: "This password reset link is invalid or expired" });

  const expiredToken = "expired-reset-token-01234567890123456789";
  resetRecord = {
    id: "expired-reset-token",
    userId: currentUser.id,
    tokenHash: createHash("sha256").update(expiredToken).digest("hex"),
    expiresAt: new Date(Date.now() - 1),
    usedAt: null,
    createdAt: new Date(),
  };
  const expired = await postAuth("reset-password", {
    token: expiredToken,
    newPassword: "AnotherStrong1!",
  });
  assert.equal(expired.status, 400);

  resetRecord = {
    ...resetRecord,
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    usedAt: new Date(),
  };
  const used = await postAuth("reset-password", {
    token: expiredToken,
    newPassword: "AnotherStrong1!",
  });
  assert.equal(used.status, 400);
});

test("GET /me accepts bearer and accessToken cookie credentials and rejects missing tokens", async () => {
  currentUser = makeUser();
  const token = makeAccessToken(currentUser);

  const bearer = await client.get("/api/auth/me").set("Authorization", `Bearer ${token}`);
  assert.equal(bearer.status, 200);
  assert.equal(bearer.body.user.id, currentUser.id);
  assert.equal(bearer.body.user.passwordHash, undefined);

  const cookie = await client.get("/api/auth/me").set("Cookie", `accessToken=${token}`);
  assert.equal(cookie.status, 200);
  assert.equal(cookie.body.user.id, currentUser.id);

  const missing = await client.get("/api/auth/me");
  assert.equal(missing.status, 401);
  assert.deepEqual(missing.body, { message: "Authentication is required" });
});

test("GET /me rejects an invalid token", async () => {
  const response = await client
    .get("/api/auth/me")
    .set("Authorization", "Bearer invalid-token");

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { message: "Invalid or expired access token" });
});

test("GET /me rejects an expired token", async () => {
  const expiredToken = jwt.sign({
    sub: testUserId,
    role: UserRole.USER,
    exp: Math.floor(Date.now() / 1000) - 1,
  }, testJwtSecret);

  const response = await client
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${expiredToken}`);

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { message: "Invalid or expired access token" });
});

test("GET /me rejects an inactive user", async () => {
  currentUser = makeUser({ isActive: false });

  const response = await client
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${makeAccessToken(currentUser)}`);

  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { message: "Invalid or expired access token" });
});

test("GET /me returns the public User shape without credentials or token records", async () => {
  currentUser = makeUser();

  const response = await client
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${makeAccessToken(currentUser)}`);

  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body), ["user"]);
  assert.deepEqual(Object.keys(response.body.user).sort(), [
    "createdAt",
    "email",
    "emailVerified",
    "id",
    "isActive",
    "mustChangePassword",
    "name",
    "role",
    "updatedAt",
  ]);
  assert.equal(response.body.user.id, currentUser.id);
  assert.equal(response.body.user.email, currentUser.email);
  assert.equal(response.body.user.passwordHash, undefined);
  assert.equal(response.body.user.passwordResetTokens, undefined);
  assert.equal(response.body.user.emailVerificationCodes, undefined);
});

test("POST /change-password remains available to forced-change users and clears the flag", async () => {
  const { hashPassword, verifyPassword } = await import("../src/modules/auth/password.js");
  currentUser = makeUser({
    passwordHash: await hashPassword("StrongPass1!"),
    mustChangePassword: true,
  });
  const token = makeAccessToken(currentUser);

  const samePassword = await client
    .post("/api/auth/change-password")
    .set("Authorization", `Bearer ${token}`)
    .send({ currentPassword: "StrongPass1!", newPassword: "StrongPass1!" });
  assert.equal(samePassword.status, 400);
  assert.equal(samePassword.body.message, "Validation failed");

  const incorrectPassword = await client
    .post("/api/auth/change-password")
    .set("Authorization", `Bearer ${token}`)
    .send({ currentPassword: "WrongPass1!", newPassword: "AnotherStrong1!" });
  assert.equal(incorrectPassword.status, 400);
  assert.deepEqual(incorrectPassword.body, { message: "Current password is incorrect" });

  const changed = await client
    .post("/api/auth/change-password")
    .set("Authorization", `Bearer ${token}`)
    .send({ currentPassword: "StrongPass1!", newPassword: "AnotherStrong1!" });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.user.id, currentUser.id);
  assert.equal(changed.body.user.passwordHash, undefined);
  assert.equal(changed.body.user.mustChangePassword, false);
  assert.equal(await verifyPassword("AnotherStrong1!", currentUser.passwordHash), true);
});

test("POST /logout requires authentication and clears the existing access cookie", async () => {
  currentUser = makeUser();
  const unauthenticated = await postAuth("logout", {});
  assert.equal(unauthenticated.status, 401);

  const oldToken = makeAccessToken(currentUser);
  const response = await client
    .post("/api/auth/logout")
    .set("Authorization", `Bearer ${oldToken}`)
    .send({});
  assert.equal(response.status, 204);
  const clearedCookie = getCookieHeader(response);
  assert.match(clearedCookie, /^accessToken=;/);
  assert.match(clearedCookie, /;\s*HttpOnly/i);
  assert.match(clearedCookie, /;\s*SameSite=Lax/i);
  assert.match(clearedCookie, /;\s*Expires=Thu, 01 Jan 1970 00:00:00 GMT/i);
  assert.doesNotMatch(clearedCookie, /;\s*Secure/i);
  assert.equal(currentUser.accessTokenVersion, 1);
  const revoked = await client.get("/api/auth/me").set("Authorization", `Bearer ${oldToken}`);
  assert.equal(revoked.status, 401);
});

test("production login cookies retain the Secure attribute", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousValidatedNodeEnv = env.NODE_ENV;
  process.env.NODE_ENV = "production";
  env.NODE_ENV = "production";

  try {
    const authControllerModuleUrl = new URL(
      "../src/modules/auth/auth.controller.js?production-cookie-characterization",
      import.meta.url,
    ).href;
    const { AuthController } = await import(authControllerModuleUrl);
    const service = {
      login: async () => ({ accessToken: "test-only-token", user: makeUser() }),
    } as unknown as AuthService;
    const controller = new AuthController(service);
    let cookieOptions: { httpOnly: boolean; sameSite: string; secure: boolean; maxAge: number } | undefined;
    const response = {
      cookie: (_name: string, _value: string, options: typeof cookieOptions) => {
        cookieOptions = options;
        return response;
      },
    } as unknown as Response;

    await controller.login(
      { email: "user@example.test", password: "StrongPass1!" },
      response,
    );

    assert.deepEqual(cookieOptions, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 24 * 60 * 60 * 1000,
    });
  } finally {
    process.env.NODE_ENV = previousNodeEnv;
    env.NODE_ENV = previousValidatedNodeEnv;
  }
});

test("CORS allows credentialed requests from the configured frontend origin", async () => {
  currentUser = makeUser();

  const response = await client
    .get("/api/auth/me")
    .set("Origin", testFrontendOrigin)
    .set("Cookie", `accessToken=${makeAccessToken(currentUser)}`);

  assert.equal(response.status, 200);
  assert.equal(response.headers["access-control-allow-origin"], testFrontendOrigin);
  assert.equal(response.headers["access-control-allow-credentials"], "true");
});

test("CORS omits allow-origin for disallowed origins without rejecting the request", async () => {
  currentUser = makeUser();

  const response = await client
    .get("/api/auth/me")
    .set("Origin", "https://disallowed.example.test")
    .set("Cookie", `accessToken=${makeAccessToken(currentUser)}`);

  assert.equal(response.status, 200);
  assert.equal(response.headers["access-control-allow-origin"], undefined);
});

test("CORS handles credentialed OPTIONS preflight for the configured frontend origin", async () => {
  const response = await client
    .options("/api/auth/login")
    .set("Origin", testFrontendOrigin)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "content-type,authorization");

  assert.equal(response.status, 204);
  assert.equal(response.headers["access-control-allow-origin"], testFrontendOrigin);
  assert.equal(response.headers["access-control-allow-credentials"], "true");
  assert.match(response.headers["access-control-allow-methods"], /\bPOST\b/i);
  assert.match(response.headers["access-control-allow-headers"], /content-type/i);
  assert.match(response.headers["access-control-allow-headers"], /authorization/i);
});

test("authentication rate limits remain grouped at 20 per 15 minutes and 5 per hour", async () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await postAuth("login", {
      email: "missing@example.test",
      password: "x",
    });
    assert.equal(response.status, 401);
  }
  const authLimited = await postAuth("register", {
    name: "New User",
    email: "limited@example.test",
    password: "StrongPass1!",
  });
  assert.equal(authLimited.status, 429);
  assert.deepEqual(authLimited.body, {
    message: "Too many authentication attempts. Please try again later.",
  });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await postAuth("forgot-password", { email: "missing@example.test" });
    assert.equal(response.status, 200);
  }
  const resetLimited = await postAuth("reset-password", {
    token: "x".repeat(32),
    newPassword: "AnotherStrong1!",
  });
  assert.equal(resetLimited.status, 429);
  assert.deepEqual(resetLimited.body, {
    message: "Too many password reset requests. Please try again later.",
  });
});
