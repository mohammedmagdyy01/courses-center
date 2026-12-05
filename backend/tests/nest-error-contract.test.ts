import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, test } from "node:test";
import supertest from "supertest";
import { z } from "zod";

process.env.NODE_ENV = "test";

const { AppError } = await import("../src/utils/app-error.js");
const { Controller, ForbiddenException, Get, Module, UnauthorizedException } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { HttpExceptionFilter } = await import("../src/common/filters/http-exception.filter.js");

class ErrorContractProbeController {
  validation(): void {
    z.string().email().parse("invalid");
  }

  notFound(): never {
    throw new AppError(404, "Resource not found");
  }

  conflict(): never {
    throw new AppError(409, "The request conflicts with current state");
  }

  unauthorized(): never {
    throw new UnauthorizedException();
  }

  forbidden(): never {
    throw new ForbiddenException();
  }

  unexpected(): never {
    throw new Error("sensitive internal details");
  }
}

Controller()(ErrorContractProbeController);

for (const [method, path] of [
  ["validation", "validation"],
  ["notFound", "not-found"],
  ["conflict", "conflict"],
  ["unauthorized", "unauthorized"],
  ["forbidden", "forbidden"],
  ["unexpected", "unexpected"],
] as const) {
  const descriptor = Object.getOwnPropertyDescriptor(ErrorContractProbeController.prototype, method);
  if (!descriptor) throw new Error(`Missing error probe method: ${method}`);
  Get(path)(ErrorContractProbeController.prototype, method, descriptor);
}

class ErrorContractTestModule {}
Module({
  controllers: [ErrorContractProbeController],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})(ErrorContractTestModule);

const app = await NestFactory.create(ErrorContractTestModule, { logger: false });
let client: ReturnType<typeof supertest>;

before(async () => {
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Error contract test app did not bind to a TCP port");
  client = supertest(`http://127.0.0.1:${address.port}`);
});

after(async () => {
  await app.close();
});

test("validation and application errors use Nest JSON contracts", async () => {
  const validation = await client.get("/validation");
  assert.equal(validation.status, 400);
  assert.match(validation.headers["content-type"] ?? "", /^application\/json/i);
  assert.equal(validation.body.message, "Validation failed");
  assert.ok(Array.isArray(validation.body.issues));

  const notFound = await client.get("/not-found");
  assert.equal(notFound.status, 404);
  assert.deepEqual(notFound.body, { message: "Resource not found" });

  const conflict = await client.get("/conflict");
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.body, { message: "The request conflicts with current state" });

  const unknown = await client.get("/unknown");
  assert.equal(unknown.status, 404);
  assert.deepEqual(unknown.body, { message: "Route not found" });
});

test("authorization and unexpected errors return JSON without internal details", async () => {
  const unauthorized = await client.get("/unauthorized");
  assert.equal(unauthorized.status, 401);
  assert.deepEqual(unauthorized.body, { message: "Unauthorized" });

  const forbidden = await client.get("/forbidden");
  assert.equal(forbidden.status, 403);
  assert.deepEqual(forbidden.body, { message: "Forbidden" });

  const unexpected = await client.get("/unexpected");
  assert.equal(unexpected.status, 500);
  assert.match(unexpected.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(unexpected.body, { message: "Internal server error" });
  assert.doesNotMatch(unexpected.text, /sensitive internal details/);
});
