import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, test } from "node:test";
import supertest from "supertest";

process.env.NODE_ENV = "test";

const { Module } = await import("@nestjs/common");
const { NestFactory } = await import("@nestjs/core");
const { ConfigService } = await import("@nestjs/config");
const { AppController } = await import("../src/nest/app.controller.js");
const { AppService } = await import("../src/nest/app.service.js");
const { PrismaService } = await import("../src/nest/prisma/prisma.service.js");

let databaseAvailable = true;
let queryCount = 0;

const prismaMock = {
  $queryRaw: async () => {
    queryCount += 1;
    if (!databaseAvailable) throw new Error("sensitive database failure details");
    return [{ "?column?": 1 }];
  },
};

class HealthEndpointTestModule {}
Module({
  controllers: [AppController],
  providers: [
    AppService,
    { provide: PrismaService, useValue: prismaMock },
  ],
})(HealthEndpointTestModule);

const app = await NestFactory.create(HealthEndpointTestModule, { logger: false });
let client: ReturnType<typeof supertest>;

before(async () => {
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Health test app did not bind to a TCP port");
  client = supertest(`http://127.0.0.1:${address.port}`);
});

after(async () => {
  await app.close();
});

test("health and readiness endpoints return Express-compatible statuses and bodies", async () => {
  const health = await client.get("/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { status: "ok" });

  databaseAvailable = true;
  queryCount = 0;
  const ready = await client.get("/ready");
  assert.equal(ready.status, 200);
  assert.deepEqual(ready.body, { status: "ready", database: "ok" });
  assert.equal(queryCount, 1);

  databaseAvailable = false;
  const unavailable = await client.get("/ready");
  assert.equal(unavailable.status, 503);
  assert.deepEqual(unavailable.body, { status: "not_ready", database: "unavailable" });
});

test("the API remains available when the database is unavailable and readiness reports 503", async () => {
  class UnavailableDatabaseTestModule {}
  Module({
    controllers: [AppController],
    providers: [
      AppService,
      PrismaService,
      {
        provide: ConfigService,
        useValue: { getOrThrow: () => "postgresql://test:test@127.0.0.1:1/test?connect_timeout=1" },
      },
    ],
  })(UnavailableDatabaseTestModule);

  const unavailableApp = await NestFactory.create(UnavailableDatabaseTestModule, { logger: false });
  try {
    await unavailableApp.listen(0, "127.0.0.1");
    const address = unavailableApp.getHttpServer().address();
    if (!address || typeof address === "string") throw new Error("Unavailable database test app did not bind to a TCP port");
    const response = await supertest(`http://127.0.0.1:${address.port}`).get("/ready");
    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { status: "not_ready", database: "unavailable" });
  } finally {
    await unavailableApp.close();
  }
});
