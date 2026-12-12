import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import type { AuthenticatedUser } from "../src/common/auth/jwt-auth.guard.js";

const testJwtSecret = "nest-jwt-guard-characterization-test-secret";
const testUserId = "guard-test-user";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/auth_guard_test";
process.env.JWT_SECRET = testJwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "auth-guard-tests@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { Controller, Get, Module, UseGuards } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { createAccessToken } = await import("../src/modules/auth/token.js");
const { CurrentUser } = await import("../src/common/auth/current-user.decorator.js");
const { JwtAuthGuard } = await import("../src/common/auth/jwt-auth.guard.js");
const { HttpExceptionFilter } = await import("../src/common/filters/http-exception.filter.js");
const { PrismaService } = await import("../src/infrastructure/prisma/prisma.service.js");

type MockDatabaseUser = {
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  accessTokenVersion: number;
};

let databaseUser: MockDatabaseUser | null = null;
let databaseFailure: Error | null = null;
let requestedUserIds: string[] = [];
let requestedSelections: Array<{ role: true; isActive: true; mustChangePassword: true; accessTokenVersion: true }> = [];

const prismaMock = {
  user: {
    findUnique: async (args: {
      where: { id: string };
      select: { role: true; isActive: true; mustChangePassword: true; accessTokenVersion: true };
    }): Promise<MockDatabaseUser | null> => {
      requestedUserIds.push(args.where.id);
      requestedSelections.push(args.select);
      if (databaseFailure) throw databaseFailure;
      return databaseUser;
    },
  },
};

class JwtGuardProbeController {
  getAuthenticatedUser(user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

const controllerPrototype = JwtGuardProbeController.prototype;
const routeDescriptor = Object.getOwnPropertyDescriptor(controllerPrototype, "getAuthenticatedUser");
if (!routeDescriptor) throw new Error("JWT guard probe route method is missing");
Get("me")(controllerPrototype, "getAuthenticatedUser", routeDescriptor);
UseGuards(JwtAuthGuard)(controllerPrototype, "getAuthenticatedUser", routeDescriptor);
CurrentUser()(controllerPrototype, "getAuthenticatedUser", 0);
Controller("auth-guard-probe")(JwtGuardProbeController);

class JwtGuardProbeModule {}
Module({
  controllers: [JwtGuardProbeController],
  providers: [
    { provide: PrismaService, useValue: prismaMock },
    JwtAuthGuard,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})(JwtGuardProbeModule);

const app = await NestFactory.create(JwtGuardProbeModule, { logger: false });
app.use(cookieParser());

let baseUrl = "";

before(async () => {
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Test HTTP server did not bind to a TCP port");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await app.close();
});

function accessToken(role = UserRole.USER): string {
  return createAccessToken({ sub: testUserId, role });
}

async function getCurrentUser(headers?: Record<string, string>): Promise<Response> {
  return fetch(`${baseUrl}/auth-guard-probe/me`, { headers });
}

beforeEach(() => {
  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  databaseFailure = null;
  requestedUserIds = [];
  requestedSelections = [];
});

test("accepts a valid Bearer token and attaches the database-backed identity", async () => {
  const response = await getCurrentUser({ Authorization: `Bearer ${accessToken()}` });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    sub: testUserId,
    role: UserRole.USER,
    mustChangePassword: false,
  });
  assert.deepEqual(requestedUserIds, [testUserId]);
  assert.deepEqual(requestedSelections, [{
    role: true,
    isActive: true,
    mustChangePassword: true,
    accessTokenVersion: true,
  }]);
});

test("accepts the accessToken cookie", async () => {
  const response = await getCurrentUser({ Cookie: `accessToken=${accessToken()}` });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    sub: testUserId,
    role: UserRole.USER,
    mustChangePassword: false,
  });
});

test("rejects a missing token", async () => {
  const response = await getCurrentUser();

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Authentication is required" });
  assert.deepEqual(requestedUserIds, []);
});

test("rejects an invalid token", async () => {
  const response = await getCurrentUser({ Authorization: "Bearer not-a-jwt" });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Invalid or expired access token" });
  assert.deepEqual(requestedUserIds, []);
});

test("rejects an expired token", async () => {
  const expiredToken = jwt.sign({
    sub: testUserId,
    role: UserRole.USER,
    exp: Math.floor(Date.now() / 1000) - 1,
  }, testJwtSecret);
  const response = await getCurrentUser({ Authorization: `Bearer ${expiredToken}` });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Invalid or expired access token" });
});

test("rejects inactive and deleted users", async () => {
  databaseUser = { role: UserRole.USER, isActive: false, mustChangePassword: false, accessTokenVersion: 0 };
  const inactive = await getCurrentUser({ Authorization: `Bearer ${accessToken()}` });
  assert.equal(inactive.status, 401);
  assert.deepEqual(await inactive.json(), { message: "Invalid or expired access token" });

  databaseUser = null;
  const deleted = await getCurrentUser({ Authorization: `Bearer ${accessToken()}` });
  assert.equal(deleted.status, 401);
  assert.deepEqual(await deleted.json(), { message: "Invalid or expired access token" });
});

test("returns a sanitized 500 when the Prisma user lookup fails", async () => {
  databaseFailure = new Error("sensitive database lookup details");

  const response = await getCurrentUser({ Authorization: `Bearer ${accessToken()}` });
  const responseBody = await response.text();

  assert.equal(response.status, 500);
  assert.deepEqual(JSON.parse(responseBody), { message: "Internal server error" });
  assert.doesNotMatch(responseBody, /sensitive database lookup details|Error:|stack/i);
});

test("uses the current database role instead of the JWT role", async () => {
  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: true, accessTokenVersion: 0 };
  const response = await getCurrentUser({
    Authorization: `Bearer ${accessToken(UserRole.USER)}`,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    sub: testUserId,
    role: UserRole.ADMIN,
    mustChangePassword: true,
  });
});

test("rejects a pre-invitation user session after role elevation increments the token version", async () => {
  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 1 };
  const oldUserToken = createAccessToken({
    sub: testUserId,
    role: UserRole.USER,
    tokenVersion: 0,
  });

  const response = await getCurrentUser({ Authorization: `Bearer ${oldUserToken}` });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Invalid or expired access token" });
});

test("CurrentUser returns only the authenticated subject and database-backed identity fields", async () => {
  const response = await getCurrentUser({ Authorization: `Bearer ${accessToken()}` });
  const user = await response.json() as AuthenticatedUser;

  assert.equal(user.sub, testUserId);
  assert.equal(user.role, UserRole.USER);
  assert.equal(user.mustChangePassword, false);
  assert.equal("passwordHash" in user, false);
  assert.deepEqual(Object.keys(user).sort(), ["mustChangePassword", "role", "sub"]);
});
