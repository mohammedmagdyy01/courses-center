import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, test } from "node:test";
import supertest from "supertest";

process.env.NODE_ENV = "test";
process.env.PORT = "4000";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/nest_module_smoke";
process.env.JWT_SECRET = "nest-module-smoke-test-secret-only-32-chars";
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "module-smoke@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { NestFactory } = await import("@nestjs/core");
const { AppModule } = await import("../src/nest/app.module.js");

const app = await NestFactory.create(AppModule, { logger: false });

before(async () => {
  await app.listen(0, "127.0.0.1");
});

after(async () => {
  await app.close();
});

test("the production AppModule resolves its providers and serves health without database access", async () => {
  const response = await supertest(app.getHttpServer()).get("/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});
