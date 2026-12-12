import assert from "node:assert/strict";
import { test } from "node:test";
import { validateIntegrationTestDatabase } from "./integration-test-database-guard.js";

const validEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  ALLOW_DESTRUCTIVE_TEST_DATABASE: "true",
  TEST_DATABASE_DISPOSABLE_CONFIRMATION: "I_CONFIRM_THIS_DATABASE_IS_DISPOSABLE",
  TEST_DATABASE_NAME: "courses_center_test",
  DATABASE_URL: "postgresql://app:local@localhost:5432/courses_center?schema=public",
  TEST_DATABASE_URL: "postgresql://test:local@127.0.0.1:5432/courses_center_test?schema=public",
  TEST_DIRECT_URL: "postgresql://test:local@127.0.0.1:5432/courses_center_test?schema=public",
};

function rejectsWith(overrides: NodeJS.ProcessEnv, message: RegExp): void {
  assert.throws(
    () => validateIntegrationTestDatabase({ ...validEnvironment, ...overrides }),
    message,
  );
}

test("rejects a missing destructive-test opt-in", () => {
  rejectsWith({ ALLOW_DESTRUCTIVE_TEST_DATABASE: undefined }, /ALLOW_DESTRUCTIVE_TEST_DATABASE/u);
});

test("rejects a false destructive-test opt-in", () => {
  rejectsWith({ ALLOW_DESTRUCTIVE_TEST_DATABASE: "false" }, /ALLOW_DESTRUCTIVE_TEST_DATABASE/u);
});

test("rejects a missing test database URL", () => {
  rejectsWith({ TEST_DATABASE_URL: undefined }, /TEST_DATABASE_URL/u);
});

test("rejects a missing NODE_ENV", () => {
  rejectsWith({ NODE_ENV: undefined }, /NODE_ENV must be exactly "test"/u);
});

test("rejects an empty NODE_ENV", () => {
  rejectsWith({ NODE_ENV: "" }, /NODE_ENV must be exactly "test"/u);
});

test("rejects the same database target as DATABASE_URL", () => {
  const target = "postgresql://test:local@localhost:5432/courses_center_test?schema=public";
  rejectsWith({
    DATABASE_URL: target,
    TEST_DATABASE_URL: target,
    TEST_DIRECT_URL: target,
  }, /distinct from DATABASE_URL/u);
});

test("rejects production environment modes", () => {
  rejectsWith({ NODE_ENV: "production" }, /NODE_ENV must be exactly "test"/u);
});

test("accepts only the exact test environment value", () => {
  assert.doesNotThrow(() => validateIntegrationTestDatabase(validEnvironment));
  rejectsWith({ NODE_ENV: " test " }, /NODE_ENV must be exactly "test"/u);
});

test("rejects a direct URL with a database name that differs only by case", () => {
  rejectsWith({
    TEST_DIRECT_URL: "postgresql://test:local@127.0.0.1:5432/Courses_Center_Test?schema=public",
  }, /same local test database/u);
});

test("rejects a direct URL with a schema that differs only by case", () => {
  rejectsWith({
    TEST_DIRECT_URL: "postgresql://test:local@127.0.0.1:5432/courses_center_test?schema=Public",
  }, /same local test database/u);
});

test("treats a case-distinct application database name as a separate PostgreSQL target", () => {
  assert.doesNotThrow(() => validateIntegrationTestDatabase({
    ...validEnvironment,
    DATABASE_URL: "postgresql://app:local@localhost:5432/Courses_Center_Test?schema=public",
  }));
});

test("rejects production-like hosted database targets", () => {
  const hostedUrl = "postgresql://test:local@db.project.supabase.co:5432/courses_center_test?schema=public";
  rejectsWith({
    TEST_DATABASE_URL: hostedUrl,
    TEST_DIRECT_URL: hostedUrl,
  }, /loopback host/u);
});

test("accepts an explicitly confirmed local disposable test target", () => {
  const settings = validateIntegrationTestDatabase(validEnvironment);
  assert.equal(settings.databaseUrl, validEnvironment.TEST_DATABASE_URL);
  assert.equal(settings.directUrl, validEnvironment.TEST_DIRECT_URL);
});

test("rejects malformed PostgreSQL URLs without exposing their contents", () => {
  const malformedUrl = "not-a-url-with-credentials";
  assert.throws(
    () => validateIntegrationTestDatabase({
      ...validEnvironment,
      TEST_DATABASE_URL: malformedUrl,
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /valid PostgreSQL URL/u);
      assert.equal(error.message.includes(malformedUrl), false);
      return true;
    },
  );
});
