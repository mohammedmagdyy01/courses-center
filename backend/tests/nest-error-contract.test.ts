import assert from "node:assert/strict";
import "reflect-metadata";
import express from "express";
import { after, before, test } from "node:test";
import supertest from "supertest";
import { z } from "zod";

process.env.NODE_ENV = "test";

const { AppError } = await import("../src/utils/app-error.js");
const { errorHandler } = await import("../src/middleware/error-handler.js");
const { Controller, ForbiddenException, Get, Module, UnauthorizedException } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { HttpExceptionFilter } = await import("../src/nest/http-exception.filter.js");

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

const nestApp = await NestFactory.create(ErrorContractTestModule, { logger: false });
let nestClient: ReturnType<typeof supertest>;
const expressApp = express();
expressApp.get("/validation", () => z.string().email().parse("invalid"));
expressApp.get("/not-found", () => {
  throw new AppError(404, "Resource not found");
});
expressApp.get("/conflict", () => {
  throw new AppError(409, "The request conflicts with current state");
});
expressApp.get("/unauthorized", () => {
  throw new AppError(401, "Authentication is required");
});
expressApp.get("/forbidden", () => {
  throw new AppError(403, "You do not have permission to perform this action");
});
expressApp.get("/unexpected", () => {
  throw new Error("sensitive internal details");
});
expressApp.use((_request, response) => {
  response.status(404).json({ message: "Route not found" });
});
expressApp.use(errorHandler);

before(async () => {
  await nestApp.listen(0, "127.0.0.1");
  const address = nestApp.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Error contract test app did not bind to a TCP port");
  nestClient = supertest(`http://127.0.0.1:${address.port}`);
});

after(async () => {
  await nestApp.close();
});

test("Express and Nest validation failures have different statuses and content types", async () => {
  const expressResponse = await supertest(expressApp).get("/validation");
  const nestResponse = await nestClient.get("/validation");

  assert.equal(expressResponse.status, 500);
  assert.match(expressResponse.headers["content-type"] ?? "", /^text\/html/i);
  assert.equal(nestResponse.status, 400);
  assert.match(nestResponse.headers["content-type"] ?? "", /^application\/json/i);
  assert.equal(nestResponse.body.message, "Validation failed");
  assert.ok(Array.isArray(nestResponse.body.issues));
});

test("AppError not-found responses differ while unknown-route responses are JSON in both apps", async () => {
  const expressAppError = await supertest(expressApp).get("/not-found");
  const nestAppError = await nestClient.get("/not-found");
  const expressUnknown = await supertest(expressApp).get("/unknown");
  const nestUnknown = await nestClient.get("/unknown");

  assert.equal(expressAppError.status, 404);
  assert.match(expressAppError.headers["content-type"] ?? "", /^text\/html/i);
  assert.equal(nestAppError.status, 404);
  assert.match(nestAppError.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestAppError.body, { message: "Resource not found" });

  const expressConflict = await supertest(expressApp).get("/conflict");
  const nestConflict = await nestClient.get("/conflict");
  assert.equal(expressConflict.status, 409);
  assert.match(expressConflict.headers["content-type"] ?? "", /^text\/html/i);
  assert.equal(nestConflict.status, 409);
  assert.match(nestConflict.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestConflict.body, { message: "The request conflicts with current state" });

  assert.equal(expressUnknown.status, 404);
  assert.match(expressUnknown.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(expressUnknown.body, { message: "Route not found" });
  assert.equal(nestUnknown.status, 404);
  assert.match(nestUnknown.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestUnknown.body, { message: "Route not found" });
});

test("Express and Nest authorization failures differ by content type and body shape", async () => {
  const expressUnauthorized = await supertest(expressApp).get("/unauthorized");
  const nestUnauthorized = await nestClient.get("/unauthorized");
  const expressForbidden = await supertest(expressApp).get("/forbidden");
  const nestForbidden = await nestClient.get("/forbidden");

  assert.equal(expressUnauthorized.status, 401);
  assert.match(expressUnauthorized.headers["content-type"] ?? "", /^text\/html/i);
  assert.equal(nestUnauthorized.status, 401);
  assert.match(nestUnauthorized.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestUnauthorized.body, { message: "Unauthorized" });

  assert.equal(expressForbidden.status, 403);
  assert.match(expressForbidden.headers["content-type"] ?? "", /^text\/html/i);
  assert.equal(nestForbidden.status, 403);
  assert.match(nestForbidden.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestForbidden.body, { message: "Forbidden" });
});

test("unexpected errors are HTML in Express and sanitized JSON in Nest", async () => {
  const expressResponse = await supertest(expressApp).get("/unexpected");
  const nestResponse = await nestClient.get("/unexpected");

  assert.equal(expressResponse.status, 500);
  assert.match(expressResponse.headers["content-type"] ?? "", /^text\/html/i);
  assert.match(expressResponse.text, /sensitive internal details/);
  assert.equal(nestResponse.status, 500);
  assert.match(nestResponse.headers["content-type"] ?? "", /^application\/json/i);
  assert.deepEqual(nestResponse.body, { message: "Internal server error" });
  assert.doesNotMatch(nestResponse.text, /sensitive internal details/);
});
