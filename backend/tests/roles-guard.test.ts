import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import type { CanActivate, Type } from "@nestjs/common";
import { UserRole } from "@prisma/client";

const testJwtSecret = "nest-roles-guard-characterization-test-secret";
const testUserId = "roles-test-user";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/roles_guard_test";
process.env.JWT_SECRET = testJwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "roles-guard-tests@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { Controller, Get, Module, SetMetadata, UseGuards } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { createAccessToken } = await import("../src/modules/auth/token.js");
const { JwtAuthGuard } = await import("../src/common/auth/jwt-auth.guard.js");
const { PasswordChangeGuard } = await import("../src/common/auth/password-change.guard.js");
const { Roles, ROLES_METADATA_KEY } = await import("../src/common/auth/roles.decorator.js");
const { RolesGuard } = await import("../src/common/auth/roles.guard.js");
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

const prismaMock = {
  user: {
    findUnique: async (): Promise<MockDatabaseUser | null> => {
      prismaLookups += 1;
      return databaseUser;
    },
  },
};

class RolesProbeController {
  adminOnly() {
    return { route: "admin" };
  }

  trainerOnly() {
    return { route: "trainer" };
  }

  adminOrTrainer() {
    return { route: "admin-or-trainer" };
  }

  noRoleMetadata() {
    return { route: "unrestricted" };
  }

  roleRequiredWithoutAuthentication() {
    return { route: "role-required" };
  }

  invalidRoleMetadata() {
    return { route: "invalid-role" };
  }

  jwtThenRole() {
    return { route: "jwt-then-role" };
  }

  jwtPasswordThenRole() {
    return { route: "jwt-password-then-role" };
  }
}

const controllerPrototype = RolesProbeController.prototype;

function decorateRoute(
  methodName: keyof RolesProbeController,
  path: string,
  guards: Array<Type<CanActivate>>,
  allowedRoles?: UserRole[],
): void {
  const descriptor = Object.getOwnPropertyDescriptor(controllerPrototype, methodName);
  if (!descriptor) throw new Error(`Missing route method: ${String(methodName)}`);
  Get(path)(controllerPrototype, methodName, descriptor);
  if (allowedRoles) Roles(...allowedRoles)(controllerPrototype, methodName, descriptor);
  UseGuards(...guards)(controllerPrototype, methodName, descriptor);
}

decorateRoute("adminOnly", "admin", [JwtAuthGuard, RolesGuard], [UserRole.ADMIN]);
decorateRoute("trainerOnly", "trainer", [JwtAuthGuard, RolesGuard], [UserRole.TRAINER]);
decorateRoute("adminOrTrainer", "admin-or-trainer", [JwtAuthGuard, RolesGuard], [UserRole.ADMIN, UserRole.TRAINER]);
decorateRoute("noRoleMetadata", "unrestricted", [RolesGuard]);
decorateRoute("roleRequiredWithoutAuthentication", "missing-identity", [RolesGuard], [UserRole.ADMIN]);
decorateRoute("invalidRoleMetadata", "invalid-role", [JwtAuthGuard, RolesGuard]);
decorateRoute("jwtThenRole", "jwt-then-role", [JwtAuthGuard, RolesGuard], [UserRole.ADMIN]);
decorateRoute(
  "jwtPasswordThenRole",
  "jwt-password-then-role",
  [JwtAuthGuard, PasswordChangeGuard, RolesGuard],
  [UserRole.ADMIN],
);

const invalidRoleDescriptor = Object.getOwnPropertyDescriptor(controllerPrototype, "invalidRoleMetadata");
if (!invalidRoleDescriptor) throw new Error("Missing invalid-role probe method");
SetMetadata(ROLES_METADATA_KEY, ["SUPERADMIN"])(
  controllerPrototype,
  "invalidRoleMetadata",
  invalidRoleDescriptor,
);
Controller("roles-probe")(RolesProbeController);

class RolesGuardProbeModule {}
Module({
  controllers: [RolesProbeController],
  providers: [
    { provide: PrismaService, useValue: prismaMock },
    JwtAuthGuard,
    PasswordChangeGuard,
    RolesGuard,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})(RolesGuardProbeModule);

const app = await NestFactory.create(RolesGuardProbeModule, { logger: false });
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
});

function accessToken(role: UserRole): string {
  return createAccessToken({ sub: testUserId, role });
}

function getRoute(path: string, role?: UserRole): Promise<Response> {
  const headers = role ? { Authorization: `Bearer ${accessToken(role)}` } : undefined;
  return fetch(`${baseUrl}/roles-probe/${path}`, { headers });
}

test("allows ADMIN on an ADMIN-only route and denies USER", async () => {
  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const admin = await getRoute("admin", UserRole.ADMIN);
  assert.equal(admin.status, 200);
  assert.deepEqual(await admin.json(), { route: "admin" });
  assert.equal(prismaLookups, 1);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const user = await getRoute("admin", UserRole.USER);
  assert.equal(user.status, 403);
  assert.deepEqual(await user.json(), { message: "You do not have permission to perform this action" });
  assert.equal(prismaLookups, 2);
});

test("allows TRAINER on a TRAINER-only route", async () => {
  databaseUser = { role: UserRole.TRAINER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const response = await getRoute("trainer", UserRole.TRAINER);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { route: "trainer" });
});

test("supports multiple allowed roles", async () => {
  databaseUser = { role: UserRole.TRAINER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const trainer = await getRoute("admin-or-trainer", UserRole.TRAINER);
  assert.equal(trainer.status, 200);

  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const admin = await getRoute("admin-or-trainer", UserRole.ADMIN);
  assert.equal(admin.status, 200);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const user = await getRoute("admin-or-trainer", UserRole.USER);
  assert.equal(user.status, 403);
});

test("allows a route with no role metadata without requiring an identity", async () => {
  const response = await getRoute("unrestricted");

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { route: "unrestricted" });
  assert.equal(prismaLookups, 0);
});

test("returns Forbidden when role metadata exists but there is no authenticated identity", async () => {
  const response = await getRoute("missing-identity");

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: "You do not have permission to perform this action" });
  assert.equal(prismaLookups, 0);
});

test("denies invalid runtime role metadata", async () => {
  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const response = await getRoute("invalid-role", UserRole.ADMIN);

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: "You do not have permission to perform this action" });
  assert.equal(prismaLookups, 1);
});

test("runs JwtAuthGuard before RolesGuard and performs only one database lookup", async () => {
  const unauthenticated = await getRoute("jwt-then-role");
  assert.equal(unauthenticated.status, 401);
  assert.equal(prismaLookups, 0);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const denied = await getRoute("jwt-then-role", UserRole.USER);
  assert.equal(denied.status, 403);
  assert.equal(prismaLookups, 1);

  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const allowed = await getRoute("jwt-then-role", UserRole.USER);
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { route: "jwt-then-role" });
  assert.equal(prismaLookups, 2);
});

test("runs JwtAuthGuard, PasswordChangeGuard, then RolesGuard with one database lookup", async () => {
  const unauthenticated = await getRoute("jwt-password-then-role");
  assert.equal(unauthenticated.status, 401);
  assert.deepEqual(await unauthenticated.json(), { message: "Authentication is required" });
  assert.equal(prismaLookups, 0);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: true, accessTokenVersion: 0 };
  const passwordChangeRequired = await getRoute("jwt-password-then-role", UserRole.USER);
  assert.equal(passwordChangeRequired.status, 403);
  assert.deepEqual(await passwordChangeRequired.json(), {
    message: "You must change your password before continuing",
  });
  assert.equal(prismaLookups, 1);

  databaseUser = { role: UserRole.USER, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const roleDenied = await getRoute("jwt-password-then-role", UserRole.USER);
  assert.equal(roleDenied.status, 403);
  assert.deepEqual(await roleDenied.json(), {
    message: "You do not have permission to perform this action",
  });
  assert.equal(prismaLookups, 2);

  databaseUser = { role: UserRole.ADMIN, isActive: true, mustChangePassword: false, accessTokenVersion: 0 };
  const allowed = await getRoute("jwt-password-then-role", UserRole.USER);
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { route: "jwt-password-then-role" });
  assert.equal(prismaLookups, 3);
});
