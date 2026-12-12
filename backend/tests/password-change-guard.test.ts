import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import type { CanActivate, ExecutionContext, Type } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import type { AuthenticatedUser } from "../src/common/auth/jwt-auth.guard.js";

const testJwtSecret = "nest-password-change-guard-test-secret-only";
const testUserId = "password-change-test-user";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/password_change_guard_test";
process.env.JWT_SECRET = testJwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "password-change-tests@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { Controller, Get, Injectable, Module, UseGuards } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { createAccessToken } = await import("../src/modules/auth/token.js");
const { CurrentUser } = await import("../src/common/auth/current-user.decorator.js");
const { JwtAuthGuard } = await import("../src/common/auth/jwt-auth.guard.js");
const { PasswordChangeGuard } = await import("../src/common/auth/password-change.guard.js");
const { HttpExceptionFilter } = await import("../src/common/filters/http-exception.filter.js");
const { PrismaService } = await import("../src/infrastructure/prisma/prisma.service.js");

type MockDatabaseUser = {
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  accessTokenVersion: number;
};

let databaseUser: MockDatabaseUser | null = null;
let prismaLookups = 0;
let injectedIdentity: unknown = null;

const prismaMock = {
  user: {
    findUnique: async (): Promise<MockDatabaseUser | null> => {
      prismaLookups += 1;
      return databaseUser;
    },
  },
};

@Injectable()
class TestIdentityGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    Reflect.set(context.switchToHttp().getRequest(), "user", injectedIdentity);
    return true;
  }
}

class PasswordChangeProbeController {
  protectedRoute(user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  passwordGuardOnly() {
    return { allowed: true };
  }

  missingState() {
    return { allowed: true };
  }

  invalidState() {
    return { allowed: true };
  }
}

const controllerPrototype = PasswordChangeProbeController.prototype;

function decorateRoute(
  methodName: keyof PasswordChangeProbeController,
  path: string,
  guards: Array<Type<CanActivate>>,
): void {
  const descriptor = Object.getOwnPropertyDescriptor(controllerPrototype, methodName);
  if (!descriptor) throw new Error(`Missing route method: ${String(methodName)}`);
  Get(path)(controllerPrototype, methodName, descriptor);
  UseGuards(...guards)(controllerPrototype, methodName, descriptor);
}

decorateRoute("protectedRoute", "protected", [JwtAuthGuard, PasswordChangeGuard]);
CurrentUser()(controllerPrototype, "protectedRoute", 0);
decorateRoute("passwordGuardOnly", "missing-identity", [PasswordChangeGuard]);
decorateRoute("missingState", "missing-state", [TestIdentityGuard, PasswordChangeGuard]);
decorateRoute("invalidState", "invalid-state", [TestIdentityGuard, PasswordChangeGuard]);
Controller("password-change-probe")(PasswordChangeProbeController);

class PasswordChangeGuardProbeModule {}
Module({
  controllers: [PasswordChangeProbeController],
  providers: [
    { provide: PrismaService, useValue: prismaMock },
    JwtAuthGuard,
    PasswordChangeGuard,
    TestIdentityGuard,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})(PasswordChangeGuardProbeModule);

const app = await NestFactory.create(PasswordChangeGuardProbeModule, { logger: false });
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

beforeEach(() => {
  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  prismaLookups = 0;
  injectedIdentity = null;
});

function accessToken(): string {
  return createAccessToken({ sub: testUserId, role: UserRole.USER });
}

function getRoute(path: string, authenticated = true): Promise<Response> {
  const headers = authenticated ? { Authorization: `Bearer ${accessToken()}` } : undefined;
  return fetch(`${baseUrl}/password-change-probe/${path}`, { headers });
}

test("allows an authenticated user when mustChangePassword is false", async () => {
  const response = await getRoute("protected");

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    sub: testUserId,
    role: UserRole.USER,
    mustChangePassword: false,
  });
  assert.equal(prismaLookups, 1);
});

test("forbids an authenticated user when mustChangePassword is true", async () => {
  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: true, accessTokenVersion: 0 };
  const response = await getRoute("protected");

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), {
    message: "You must change your password before continuing",
  });
  assert.equal(prismaLookups, 1);
});

test("returns 401 when the PasswordChangeGuard receives no authenticated identity", async () => {
  const response = await getRoute("missing-identity", false);

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Authentication is required" });
  assert.equal(prismaLookups, 0);
});

test("fails closed with a sanitized 500 when password-change state is missing or invalid", async () => {
  injectedIdentity = { sub: testUserId, role: UserRole.USER };
  const missing = await getRoute("missing-state", false);
  assert.equal(missing.status, 500);
  assert.deepEqual(await missing.json(), { message: "Internal server error" });

  injectedIdentity = {
    sub: testUserId,
    role: UserRole.USER,
    mustChangePassword: "false",
  };
  const invalid = await getRoute("invalid-state", false);
  assert.equal(invalid.status, 500);
  assert.deepEqual(await invalid.json(), { message: "Internal server error" });
  assert.equal(prismaLookups, 0);
});

test("JwtAuthGuard runs first and PasswordChangeGuard does not make another Prisma lookup", async () => {
  const unauthenticated = await getRoute("protected", false);
  assert.equal(unauthenticated.status, 401);
  assert.deepEqual(await unauthenticated.json(), { message: "Authentication is required" });
  assert.equal(prismaLookups, 0);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: true, accessTokenVersion: 0 };
  const restricted = await getRoute("protected");
  assert.equal(restricted.status, 403);
  assert.equal(prismaLookups, 1);
});
