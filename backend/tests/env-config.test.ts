import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const envModuleUrl = new URL("../src/config/env.js", import.meta.url).href;
const projectRootUrl = new URL("../../", import.meta.url);
const migrationPreflightUrl = new URL("scripts/migration-preflight.mjs", projectRootUrl);
const secretMarker = "synthetic-secret-marker";
const migrationDatabaseUrl = "postgresql://test:test@127.0.0.1:5432/migration_test";
const migrationDirectUrl = "postgresql://test:test@127.0.0.1:5432/migration_direct_test";

function isolatedEnvironment(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const key of ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]) {
    const value = process.env[key];
    if (value) environment[key] = value;
  }
  return { ...environment, ...overrides };
}

test("environment validation fails safely and applies only local development defaults", () => {
  const code = `
    const { parseEnv } = await import(${JSON.stringify(envModuleUrl)});
    const database = "postgresql://test:test@127.0.0.1:5432/config_test";
    const jwt = "synthetic-test-secret-long-enough-for-validation";
    const development = { NODE_ENV: "development", DATABASE_URL: database, JWT_SECRET: jwt };
    const production = {
      NODE_ENV: "production",
      DATABASE_URL: database,
      JWT_SECRET: jwt,
      FRONTEND_URL: "https://courses.example.test",
      RESEND_API_KEY: "synthetic-resend-key",
      EMAIL_FROM: "notifications@example.test",
      CLOUDINARY_CLOUD_NAME: "synthetic-cloud",
      CLOUDINARY_API_KEY: "synthetic-cloud-key",
      CLOUDINARY_API_SECRET: "synthetic-cloud-secret",
    };
    const capture = (input) => {
      try {
        const parsed = parseEnv(input);
        return { valid: true, frontendUrl: parsed.FRONTEND_URL };
      } catch (error) {
        return { valid: false, message: error instanceof Error ? error.message : "unknown validation error" };
      }
    };
    const verificationDisabled = parseEnv({ ...development, REQUIRE_EMAIL_VERIFICATION: "false" });
    const verificationDisabledValue = verificationDisabled.REQUIRE_EMAIL_VERIFICATION;
    const missingFrontend = { ...production };
    delete missingFrontend.FRONTEND_URL;
    const httpFrontend = { ...production, FRONTEND_URL: "http://courses.example.test" };
    const localhostFrontend = { ...production, FRONTEND_URL: "https://localhost:3000" };
    const missingResend = { ...production };
    delete missingResend.RESEND_API_KEY;
    const verificationDisabledNoResend = capture({
      ...production,
      NODE_ENV: "production",
      REQUIRE_EMAIL_VERIFICATION: "false",
      RESEND_API_KEY: undefined,
      EMAIL_FROM: undefined,
    });
    const verificationDisabledInvalidSender = capture({
      ...production,
      REQUIRE_EMAIL_VERIFICATION: "false",
      RESEND_API_KEY: "synthetic-resend-key",
      EMAIL_FROM: "onboarding@resend.dev",
    });
    const partialCloudinary = { ...development, CLOUDINARY_CLOUD_NAME: "synthetic-cloud" };
    const developmentCloudinaryWithoutToken = capture({
      ...development,
      CLOUDINARY_CLOUD_NAME: "synthetic-cloud",
      CLOUDINARY_API_KEY: "synthetic-cloud-key",
      CLOUDINARY_API_SECRET: "synthetic-cloud-secret",
    });
    const missingCloudinary = { ...production };
    delete missingCloudinary.CLOUDINARY_CLOUD_NAME;
    delete missingCloudinary.CLOUDINARY_API_KEY;
    delete missingCloudinary.CLOUDINARY_API_SECRET;
    const secretLeak = capture({ ...development, JWT_SECRET: ${JSON.stringify(secretMarker)} });
    const missingNodeEnv = { DATABASE_URL: database, JWT_SECRET: jwt };

    console.log("ENV_AUDIT_RESULT=" + JSON.stringify({
      missingNodeEnv: capture(missingNodeEnv),
      validDevelopment: capture(development),
      verificationDisabled: verificationDisabledValue,
      validProduction: capture(production),
      missingFrontend: capture(missingFrontend),
      httpFrontend: capture(httpFrontend),
      localhostFrontend: capture(localhostFrontend),
      missingResend: capture(missingResend),
      verificationDisabledNoResend,
      verificationDisabledInvalidSender,
      partialCloudinary: capture(partialCloudinary),
      developmentCloudinaryWithoutToken,
      missingCloudinary: capture(missingCloudinary),
      secretLeak,
    }));
  `;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: isolatedEnvironment({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@127.0.0.1:5432/bootstrap_test",
      JWT_SECRET: "synthetic-bootstrap-secret-long-enough",
    }),
  });
  assert.equal(child.status, 0, "isolated environment validation subprocess should complete");

  const resultLine = child.stdout.split(/\r?\n/).find((line) => line.startsWith("ENV_AUDIT_RESULT="));
  assert.ok(resultLine, "environment validation subprocess should return its test results");
  const results = JSON.parse(resultLine.slice("ENV_AUDIT_RESULT=".length)) as Record<string, {
    valid: boolean;
    frontendUrl?: string;
    message?: string;
    [key: string]: unknown;
  }>;

  assert.equal(results.missingNodeEnv.valid, false);
  assert.equal(results.missingNodeEnv.message?.includes("NODE_ENV"), true);
  assert.equal(results.validDevelopment.valid, true);
  assert.equal(results.validDevelopment.frontendUrl, "http://localhost:3000");
  assert.equal(results.verificationDisabled, false);
  assert.equal(results.validProduction.valid, true);
  assert.equal(results.missingFrontend.message?.includes("FRONTEND_URL is required in production"), true);
  assert.equal(results.httpFrontend.message?.includes("FRONTEND_URL must use HTTPS"), true);
  assert.equal(results.localhostFrontend.message?.includes("must not point to localhost"), true);
  assert.equal(results.missingResend.message?.includes("RESEND_API_KEY is required in production"), true);
  assert.equal(results.verificationDisabledNoResend.valid, true);
  assert.equal(results.verificationDisabledInvalidSender.message?.includes("EMAIL_FROM must use a verified sender address"), true);
  assert.equal(results.partialCloudinary.message?.includes("must be configured together"), true);
  assert.equal(results.developmentCloudinaryWithoutToken.valid, true);
  assert.equal(results.missingCloudinary.message?.includes("required in production"), true);
  assert.equal(results.secretLeak.message?.includes(secretMarker), false, "validation diagnostics must not echo the supplied secret");
});

function inTemporaryDirectory(run: (directory: string) => void): void {
  const directory = mkdtempSync(join(tmpdir(), "migration-preflight-"));
  try {
    run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function runMigrationPreflight(cwd: string, environment: NodeJS.ProcessEnv = {}) {
  const preflightPath = fileURLToPath(migrationPreflightUrl);
  return spawnSync(process.execPath, [preflightPath], {
    cwd,
    encoding: "utf8",
    env: isolatedEnvironment(environment),
  });
}

test("migration preflight accepts both URLs from the process environment", () => {
  inTemporaryDirectory((directory) => {
    const result = runMigrationPreflight(directory, {
      DATABASE_URL: migrationDatabaseUrl,
      DIRECT_URL: migrationDirectUrl,
    });
    assert.equal(result.status, 0, result.stderr);
  });
});

test("migration preflight loads both URLs from the working directory .env", () => {
  inTemporaryDirectory((directory) => {
    writeFileSync(join(directory, ".env"), `DATABASE_URL=${migrationDatabaseUrl}\nDIRECT_URL=${migrationDirectUrl}\n`);
    const result = runMigrationPreflight(directory);
    assert.equal(result.status, 0, result.stderr);
  });
});

test("migration preflight reports missing variables without exposing URL values", () => {
  inTemporaryDirectory((directory) => {
    const missingDirectUrl = runMigrationPreflight(directory, {
      DATABASE_URL: migrationDatabaseUrl,
    });
    const missingOutput = `${missingDirectUrl.stdout}${missingDirectUrl.stderr}`;

    assert.equal(missingDirectUrl.status, 1);
    assert.equal(missingOutput.includes("DIRECT_URL"), true);
    assert.equal(missingOutput.includes(migrationDatabaseUrl), false);
  });
});

test("process environment values override the working directory .env", () => {
  inTemporaryDirectory((directory) => {
    const marker = "synthetic-invalid-url-marker";
    writeFileSync(join(directory, ".env"), `DATABASE_URL=${marker}\nDIRECT_URL=${marker}\n`);
    const result = runMigrationPreflight(directory, {
      DATABASE_URL: migrationDatabaseUrl,
      DIRECT_URL: migrationDirectUrl,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(`${result.stdout}${result.stderr}`.includes(marker), false);
  });
});

test("migration preflight errors do not print invalid URL contents", () => {
  inTemporaryDirectory((directory) => {
    const marker = "synthetic-invalid-url-marker";
    const result = runMigrationPreflight(directory, {
      DATABASE_URL: marker,
      DIRECT_URL: migrationDirectUrl,
    });
    const output = `${result.stdout}${result.stderr}`;
    assert.equal(result.status, 1);
    assert.equal(output.includes("DATABASE_URL"), true);
    assert.equal(output.includes(marker), false);
  });
});
