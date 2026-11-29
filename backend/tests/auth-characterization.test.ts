import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, beforeEach, test } from "node:test";
import cookieParser from "cookie-parser";
import express, { type Request, type Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import supertest from "supertest";
import { UserRole, type User } from "@prisma/client";
import type { AuthenticatedRequest } from "../src/middleware/auth.js";
import type { AuthService } from "../src/modules/auth/auth.service.js";

const testJwtSecret = "auth-characterization-test-secret-only";
const defaultIp = "192.0.2.10";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/auth_unit_test";
process.env.JWT_SECRET = testJwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "auth-tests@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { env } = await import("../src/config/env.js");
const { prisma } = await import("../src/lib/prisma.js");
const { authenticate, authorize } = await import("../src/middleware/auth.js");
const { errorHandler } = await import("../src/middleware/error-handler.js");
const { authRateLimit, passwordResetRateLimit } = await import("../src/middleware/rate-limit.js");
const { authRouter } = await import("../src/modules/auth/auth.routes.js");
const { hashPassword, verifyPassword } = await import("../src/modules/auth/password.js");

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
let resetTokenUsedIds: string[] = [];
let emailMessages: Array<{ text: string }> = [];
let emailResponseStatus = 200;
const originalFetch = globalThis.fetch;
const originalResendApiKey = env.RESEND_API_KEY;
const originalEmailFrom = env.EMAIL_FROM;
const originalFrontendUrl = env.FRONTEND_URL;

env.RESEND_API_KEY = "test-resend-key";
env.EMAIL_FROM = "auth-tests@example.test";
env.FRONTEND_URL = "http://localhost:3000";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date();
  return {
    id: "auth-test-user",
    name: "Test User",
    email: "user@example.test",
    passwordHash: "unused-test-password-hash",
    role: UserRole.USER,
    isActive: true,
    mustChangePassword: false,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const fakeUserDelegate = {
  findUnique: async (args: { where: { id?: string; email?: string } }): Promise<User | null> => {
    if (!currentUser) return null;
    if (args.where.id && args.where.id !== currentUser.id) return null;
    if (args.where.email && args.where.email !== currentUser.email) return null;
    return currentUser;
  },
  create: async (args: { data: Partial<User> & Pick<User, "name" | "email" | "passwordHash"> }): Promise<User> => {
    currentUser = makeUser(args.data);
    return currentUser;
  },
  update: async (args: { where: { id: string }; data: Partial<User> }): Promise<User> => {
    if (!currentUser || currentUser.id !== args.where.id) throw new Error("Test user not found");
    currentUser = { ...currentUser, ...args.data, updatedAt: new Date() };
    return currentUser;
  },
};

const fakeVerificationDelegate = {
  create: async (args: { data: Pick<VerificationRecord, "userId" | "codeHash" | "expiresAt"> }): Promise<VerificationRecord> => {
    verificationRecord = {
      id: "test-verification-code",
      ...args.data,
      usedAt: null,
      attempts: 0,
      createdAt: new Date(),
    };
    return verificationRecord;
  },
  findFirst: async (args: { where: { userId: string; usedAt: null } }): Promise<VerificationRecord | null> => (
    verificationRecord?.userId === args.where.userId && verificationRecord.usedAt === null
      ? verificationRecord
      : null
  ),
  update: async (args: { where: { id: string }; data: { attempts?: { increment: number } } }): Promise<VerificationRecord> => {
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
  create: async (args: { data: Pick<ResetRecord, "userId" | "tokenHash" | "expiresAt"> }): Promise<ResetRecord> => {
    resetRecord = {
      id: "test-reset-token",
      ...args.data,
      usedAt: null,
      createdAt: new Date(),
    };
    return resetRecord;
  },
  findUnique: async (args: { where: { tokenHash: string } }): Promise<(ResetRecord & { user: User }) | null> => (
    resetRecord?.tokenHash === args.where.tokenHash && currentUser
      ? { ...resetRecord, user: currentUser }
      : null
  ),
  update: async (args: { where: { id: string }; data: { usedAt: Date } }): Promise<ResetRecord> => {
    if (!resetRecord || resetRecord.id !== args.where.id) throw new Error("Test reset token not found");
    resetRecord.usedAt = args.data.usedAt;
    resetTokenUsedIds.push(resetRecord.id);
    return resetRecord;
  },
  deleteMany: async (args: { where: { userId: string } }): Promise<{ count: number }> => {
    if (resetRecord?.userId === args.where.userId) {
      resetRecord = null;
      return { count: 1 };
    }
    return { count: 0 };
  },
};

const prismaDelegates = {
  user: fakeUserDelegate,
  emailVerificationCode: fakeVerificationDelegate,
  passwordResetToken: fakeResetTokenDelegate,
};
const originalPrismaDescriptors = new Map<string, PropertyDescriptor | undefined>();
for (const [name, delegate] of Object.entries(prismaDelegates)) {
  originalPrismaDescriptors.set(name, Object.getOwnPropertyDescriptor(prisma, name));
  Object.defineProperty(prisma, name, { configurable: true, value: delegate });
}

globalThis.fetch = async (_input, init) => {
  const payload = JSON.parse(String(init?.body)) as { text: string };
  emailMessages.push({ text: payload.text });
  return new Response(null, { status: emailResponseStatus });
};

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use((request, _response, next) => {
  const testIp = request.get("x-characterization-ip") ?? defaultIp;
  Object.defineProperty(request, "ip", { configurable: true, value: testIp });
  next();
});
app.use("/api/auth", authRouter);
app.get(
  "/__auth_probe/admin",
  authenticate,
  authorize(UserRole.ADMIN),
  (request, response) => {
    response.json({ role: (request as AuthenticatedRequest).user.role });
  },
);
app.use(errorHandler);

const client = supertest(app);

function postAuth(path: string, body: unknown, ip = defaultIp) {
  return client.post(`/api/auth/${path}`).set("x-characterization-ip", ip).send(body);
}

function getAuth(path: string, ip = defaultIp) {
  return client.get(`/api/auth/${path}`).set("x-characterization-ip", ip);
}

function makeAccessToken(userId: string, role: UserRole, expired = false): string {
  if (expired) return jwt.sign({ sub: userId, role, exp: 1 }, testJwtSecret);
  return jwt.sign({ sub: userId, role }, testJwtSecret, { expiresIn: "1d" });
}

function getCookieHeader(response: { headers: Record<string, string | string[] | undefined> }): string {
  const setCookie = response.headers["set-cookie"];
  assert.ok(setCookie);
  return Array.isArray(setCookie) ? setCookie[0] : setCookie;
}

function assertDefaultExpressError(response: supertest.Response, status: number): void {
  assert.equal(response.status, status);
  assert.match(response.headers["content-type"] ?? "", /^text\/html/i);
  assert.match(response.text, /<!DOCTYPE html>/i);
}

beforeEach(() => {
  currentUser = null;
  verificationRecord = null;
  resetRecord = null;
  resetTokenUsedIds = [];
  emailMessages = [];
  emailResponseStatus = 200;
  authRateLimit.resetKey(defaultIp);
  passwordResetRateLimit.resetKey(defaultIp);
});

after(async () => {
  globalThis.fetch = originalFetch;
  env.RESEND_API_KEY = originalResendApiKey;
  env.EMAIL_FROM = originalEmailFrom;
  env.FRONTEND_URL = originalFrontendUrl;
  for (const [name, descriptor] of originalPrismaDescriptors) {
    if (descriptor) Object.defineProperty(prisma, name, descriptor);
    else Reflect.deleteProperty(prisma, name);
  }
  await prisma.$disconnect();
});

test("register normalizes input, strips unknown fields, creates a pending user, and sends verification email", async () => {
  const response = await postAuth("register", {
    name: "  New User  ",
    email: " New.User@Example.Test ",
    password: "StrongPass1!",
    ignored: "not retained",
  });

  assert.equal(response.status, 201);
  assert.deepEqual(response.body, { email: "new.user@example.test" });
  assert.equal(currentUser?.name, "New User");
  assert.equal(currentUser?.email, "new.user@example.test");
  assert.equal(currentUser?.emailVerified, false);
  assert.ok(currentUser?.passwordHash);
  assert.notEqual(currentUser?.passwordHash, "StrongPass1!");
  assert.equal(verificationRecord?.attempts, 0);
  assert.equal(emailMessages.length, 1);
  assert.match(emailMessages[0].text, /verification code is \d{6}/);
  assert.equal(response.headers["set-cookie"], undefined);
});

test("register returns the existing validation and duplicate-email errors", async () => {
  const invalid = await postAuth("register", {
    name: "A",
    email: "invalid",
    password: "weak",
  });
  assertDefaultExpressError(invalid, 500);

  currentUser = makeUser();
  const duplicate = await postAuth("register", {
    name: "Another User",
    email: currentUser.email,
    password: "StrongPass1!",
  });
  assertDefaultExpressError(duplicate, 409);
});

test("registration email failure leaves the created account and verification code in place", async () => {
  emailResponseStatus = 422;
  const registration = {
    name: "Pending User",
    email: "pending@example.test",
    password: "StrongPass1!",
  };
  const failedDelivery = await postAuth("register", registration);

  assertDefaultExpressError(failedDelivery, 500);
  assert.equal(currentUser?.email, registration.email);
  assert.ok(verificationRecord);
  assert.equal(emailMessages.length, 1);

  emailResponseStatus = 200;
  const retry = await postAuth("register", registration);
  assertDefaultExpressError(retry, 409);
});

test("login normalizes email, returns only the public user, and sets the existing access cookie", async () => {
  currentUser = makeUser({ passwordHash: await hashPassword("StrongPass1!") });
  const response = await postAuth("login", {
    email: " USER@EXAMPLE.TEST ",
    password: "StrongPass1!",
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.id, currentUser.id);
  assert.equal(response.body.user.email, currentUser.email);
  assert.equal(response.body.user.emailVerified, true);
  assert.equal(response.body.user.passwordHash, undefined);

  const cookie = getCookieHeader(response);
  assert.match(cookie, /^accessToken=/);
  assert.match(cookie, /;\s*HttpOnly/i);
  assert.match(cookie, /;\s*SameSite=Lax/i);
  assert.match(cookie, /;\s*Max-Age=86400/i);
  assert.doesNotMatch(cookie, /;\s*Secure/i);

  const token = cookie.slice("accessToken=".length).split(";")[0];
  const payload = jwt.verify(token, testJwtSecret) as JwtPayload;
  assert.equal(payload.sub, currentUser.id);
  assert.equal(payload.role, currentUser.role);
  assert.equal(payload.exp! - payload.iat!, 86400);
});

test("login marks the access cookie Secure when the controller is initialized in production", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    const { AuthController: ProductionAuthController } = await import(
      "../src/modules/auth/auth.controller.js?production-cookie-characterization"
    );
    const service = {
      login: async () => ({ accessToken: "test-only-token", user: makeUser() }),
    } as unknown as AuthService;
    const controller = new ProductionAuthController(service);
    let cookieOptions: { httpOnly: boolean; sameSite: string; secure: boolean; maxAge: number } | undefined;
    const response = {
      cookie: (_name: string, _value: string, options: typeof cookieOptions) => {
        cookieOptions = options;
        return response;
      },
      json: () => response,
    } as unknown as Response;

    await controller.login(
      { body: { email: "user@example.test", password: "StrongPass1!" } } as Request,
      response,
    );

    assert.deepEqual(cookieOptions, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 24 * 60 * 60 * 1000,
    });
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test("login preserves invalid-credentials and unverified-account statuses", async () => {
  currentUser = makeUser({ passwordHash: await hashPassword("StrongPass1!") });
  const invalidCredentials = await postAuth("login", {
    email: currentUser.email,
    password: "WrongPass1!",
  });
  assertDefaultExpressError(invalidCredentials, 401);

  currentUser = makeUser({
    passwordHash: await hashPassword("StrongPass1!"),
    emailVerified: false,
  });
  const unverified = await postAuth("login", {
    email: currentUser.email,
    password: "StrongPass1!",
  });
  assertDefaultExpressError(unverified, 403);
});

test("verify-email rejects invalid codes and issues a cookie after successful verification", async () => {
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
  assertDefaultExpressError(wrongCode, 400);
  assert.equal(verificationRecord?.attempts, 1);

  const verified = await postAuth("verify-email", { email: currentUser.email, code });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.user.emailVerified, true);
  assert.match(getCookieHeader(verified), /^accessToken=/);
  assert.equal(verificationRecord, null);
});

test("verify-email rejects expired and exhausted verification codes", async () => {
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
  assertDefaultExpressError(expired, 400);

  verificationRecord = {
    ...verificationRecord!,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    attempts: 5,
  };
  const exhausted = await postAuth("verify-email", { email: currentUser.email, code: "482631" });
  assertDefaultExpressError(exhausted, 400);
});

test("forgot-password is enumeration-safe and reset-password consumes a valid emailed token", async () => {
  const unknownAccount = await postAuth("forgot-password", { email: "missing@example.test" });
  assert.equal(unknownAccount.status, 200);
  assert.deepEqual(unknownAccount.body, {
    message: "If the email exists, a password reset link has been sent",
  });
  assert.equal(emailMessages.length, 0);

  currentUser = makeUser();
  const forgot = await postAuth("forgot-password", { email: currentUser.email });
  assert.equal(forgot.status, 200);
  assert.deepEqual(forgot.body, unknownAccount.body);
  assert.equal(emailMessages.length, 1);

  const resetUrl = emailMessages[0].text.match(/https?:\/\/\S+/)?.[0];
  assert.ok(resetUrl);
  const resetToken = new URL(resetUrl).searchParams.get("token");
  assert.ok(resetToken);

  const reset = await postAuth("reset-password", {
    token: resetToken,
    newPassword: "AnotherStrong1!",
  });
  assert.equal(reset.status, 200);
  assert.equal(reset.body.user.id, currentUser.id);
  assert.equal(reset.body.user.passwordHash, undefined);
  assert.equal(await verifyPassword("AnotherStrong1!", currentUser.passwordHash), true);
  assert.deepEqual(resetTokenUsedIds, ["test-reset-token"]);
  assert.equal(resetRecord, null);
  assert.equal(reset.headers["set-cookie"], undefined);

  const invalid = await postAuth("reset-password", {
    token: "x".repeat(32),
    newPassword: "AnotherStrong1!",
  });
  assertDefaultExpressError(invalid, 400);
});

test("forgot-password and reset-password preserve validation response shapes", async () => {
  const invalidEmail = await postAuth("forgot-password", { email: "not-an-email" });
  assertDefaultExpressError(invalidEmail, 500);

  const invalidReset = await postAuth("reset-password", {
    token: "short",
    newPassword: "weak",
  });
  assertDefaultExpressError(invalidReset, 500);
});

test("reset-password rejects expired and previously used tokens", async () => {
  currentUser = makeUser();
  const token = "test-reset-token-value-0123456789";
  const tokenHash = createHash("sha256").update(token).digest("hex");
  resetRecord = {
    id: "test-reset-token",
    userId: currentUser.id,
    tokenHash,
    expiresAt: new Date(Date.now() - 1),
    usedAt: null,
    createdAt: new Date(),
  };

  const expired = await postAuth("reset-password", {
    token,
    newPassword: "AnotherStrong1!",
  });
  assertDefaultExpressError(expired, 400);

  resetRecord = {
    ...resetRecord!,
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    usedAt: new Date(),
  };
  const used = await postAuth("reset-password", {
    token,
    newPassword: "AnotherStrong1!",
  });
  assertDefaultExpressError(used, 400);
});

test("GET /me accepts bearer and cookie credentials and rejects missing, invalid, expired, and inactive-user cases", async () => {
  currentUser = makeUser();
  const token = makeAccessToken(currentUser.id, UserRole.USER);

  const bearer = await getAuth("me").set("Authorization", `Bearer ${token}`);
  assert.equal(bearer.status, 200);
  assert.equal(bearer.body.user.id, currentUser.id);

  const cookie = await getAuth("me").set("Cookie", `accessToken=${token}`);
  assert.equal(cookie.status, 200);
  assert.equal(cookie.body.user.id, currentUser.id);

  const missing = await getAuth("me");
  assertDefaultExpressError(missing, 401);

  const invalid = await getAuth("me").set("Authorization", "Bearer invalid-token");
  assertDefaultExpressError(invalid, 401);

  const expired = await getAuth("me").set(
    "Authorization",
    `Bearer ${makeAccessToken(currentUser.id, UserRole.USER, true)}`,
  );
  assertDefaultExpressError(expired, 401);

  currentUser = makeUser({ isActive: false });
  const inactive = await getAuth("me").set(
    "Authorization",
    `Bearer ${makeAccessToken(currentUser.id, UserRole.USER)}`,
  );
  assertDefaultExpressError(inactive, 401);
});

test("authorization uses the current database role rather than the JWT role", async () => {
  currentUser = makeUser({ role: UserRole.ADMIN });
  const staleUserToken = makeAccessToken(currentUser.id, UserRole.USER);
  const promoted = await client
    .get("/__auth_probe/admin")
    .set("x-characterization-ip", defaultIp)
    .set("Authorization", `Bearer ${staleUserToken}`);
  assert.equal(promoted.status, 200);
  assert.deepEqual(promoted.body, { role: UserRole.ADMIN });

  currentUser = makeUser({ role: UserRole.USER });
  const staleAdminToken = makeAccessToken(currentUser.id, UserRole.ADMIN);
  const demoted = await client
    .get("/__auth_probe/admin")
    .set("x-characterization-ip", defaultIp)
    .set("Authorization", `Bearer ${staleAdminToken}`);
  assertDefaultExpressError(demoted, 403);
});

test("change-password validates input and updates the password for the authenticated user", async () => {
  currentUser = makeUser({ passwordHash: await hashPassword("StrongPass1!") });
  const token = makeAccessToken(currentUser.id, UserRole.USER);

  const invalidSamePassword = await postAuth("change-password", {
    currentPassword: "StrongPass1!",
    newPassword: "StrongPass1!",
  }).set("Authorization", `Bearer ${token}`);
  assertDefaultExpressError(invalidSamePassword, 500);

  const incorrectCurrentPassword = await postAuth("change-password", {
    currentPassword: "WrongPass1!",
    newPassword: "AnotherStrong1!",
  }).set("Authorization", `Bearer ${token}`);
  assertDefaultExpressError(incorrectCurrentPassword, 400);

  const changed = await postAuth("change-password", {
    currentPassword: "StrongPass1!",
    newPassword: "AnotherStrong1!",
  }).set("Authorization", `Bearer ${token}`);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.user.id, currentUser.id);
  assert.equal(changed.body.user.passwordHash, undefined);
  assert.equal(await verifyPassword("AnotherStrong1!", currentUser.passwordHash), true);
});

test("logout requires authentication and clears the accessToken cookie with the existing attributes", async () => {
  currentUser = makeUser();
  const token = makeAccessToken(currentUser.id, UserRole.USER);

  const unauthenticated = await postAuth("logout", {});
  assertDefaultExpressError(unauthenticated, 401);

  const response = await postAuth("logout", {}).set("Authorization", `Bearer ${token}`);
  assert.equal(response.status, 204);
  const clearedCookie = getCookieHeader(response);
  assert.match(clearedCookie, /^accessToken=;/);
  assert.match(clearedCookie, /;\s*HttpOnly/i);
  assert.match(clearedCookie, /;\s*SameSite=Lax/i);
  assert.match(clearedCookie, /;\s*Expires=Thu, 01 Jan 1970 00:00:00 GMT/i);
  assert.doesNotMatch(clearedCookie, /;\s*Secure/i);
});

test("authentication and password-reset route groups preserve their rate limits", async () => {
  const authIp = "198.51.100.20";
  const resetIp = "198.51.100.21";
  authRateLimit.resetKey(authIp);
  passwordResetRateLimit.resetKey(resetIp);

  try {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await postAuth("login", {
        email: "missing@example.test",
        password: "x",
      }, authIp);
      assert.equal(response.status, 401);
    }
    const authLimited = await postAuth("login", {
      email: "missing@example.test",
      password: "x",
    }, authIp);
    assert.equal(authLimited.status, 429);
    assert.deepEqual(authLimited.body, {
      message: "Too many authentication attempts. Please try again later.",
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await postAuth("forgot-password", { email: "missing@example.test" }, resetIp);
      assert.equal(response.status, 200);
    }
    const resetLimited = await postAuth("forgot-password", { email: "missing@example.test" }, resetIp);
    assert.equal(resetLimited.status, 429);
    assert.deepEqual(resetLimited.body, {
      message: "Too many password reset requests. Please try again later.",
    });
  } finally {
    authRateLimit.resetKey(authIp);
    passwordResetRateLimit.resetKey(resetIp);
  }
});
