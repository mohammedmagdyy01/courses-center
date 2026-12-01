import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { env } from "../src/config/env.js";
import {
  sendAdminInvitationEmail,
  sendEmailVerificationCode,
  sendPasswordResetEmail,
} from "../src/modules/auth/email.js";

test("production configuration requires Resend and a non-default sender address", () => {
  const envModuleUrl = new URL("../src/config/env.ts", import.meta.url).href;
  const bootstrap = `await import(${JSON.stringify(envModuleUrl)})`;
  const baseEnv = {
    ...process.env,
    NODE_ENV: "production",
    FRONTEND_URL: "https://courses.example.test",
    DATABASE_URL: "postgresql://test:test@localhost/test",
    JWT_SECRET: "test-secret-that-is-long-enough-for-validation",
  };
  Object.assign(baseEnv, {
    CLOUDINARY_CLOUD_NAME: "test-cloud",
    CLOUDINARY_API_KEY: "test-cloud-key",
    CLOUDINARY_API_SECRET: "test-cloud-secret",
  });
  const missingEmailConfiguration = { ...baseEnv, EMAIL_FROM: "onboarding@resend.dev" };
  delete missingEmailConfiguration.RESEND_API_KEY;
  const tsxLoaderUrl = new URL("../node_modules/tsx/dist/loader.mjs", import.meta.url).href;
  const invalidConfiguration = spawnSync(process.execPath, ["--import", tsxLoaderUrl, "--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: missingEmailConfiguration,
  });
  const invalidOutput = `${invalidConfiguration.stdout}${invalidConfiguration.stderr}`;

  assert.notEqual(invalidConfiguration.status, 0);
  assert.match(invalidOutput, /RESEND_API_KEY is required in production/);
  assert.match(invalidOutput, /EMAIL_FROM must use a verified sender address in production/);

  const validConfiguration = spawnSync(process.execPath, ["--import", tsxLoaderUrl, "--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: { ...baseEnv, RESEND_API_KEY: "test-resend-key", EMAIL_FROM: "courses@example.com" },
  });

  assert.equal(validConfiguration.status, 0, validConfiguration.stderr);
});

test("email delivery never logs secrets when configuration is missing or the provider rejects a message", async () => {
  const originalApiKey = env.RESEND_API_KEY;
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const originalConsoleInfo = console.info;
  const logEntries: string[] = [];
  const resetUrl = "https://courses.example/reset-password?token=reset-secret";
  const invitationUrl = "https://courses.example/accept-admin-invite?token=invite-secret";
  const verificationCode = "731942";
  const recipient = "learner@example.com";
  const senders = [
    () => sendPasswordResetEmail(recipient, resetUrl),
    () => sendEmailVerificationCode(recipient, verificationCode),
    () => sendAdminInvitationEmail(recipient, invitationUrl),
  ];

  console.error = (...values: unknown[]) => logEntries.push(values.join(" "));
  console.info = (...values: unknown[]) => logEntries.push(values.join(" "));

  try {
    env.RESEND_API_KEY = undefined;

    for (const send of senders) {
      await assert.rejects(send, /Email delivery is not configured/);
    }

    assert.equal(logEntries.length, 3);
    assert.doesNotMatch(logEntries.join("\n"), /reset-secret|invite-secret|731942|learner@example\.com/);

    env.RESEND_API_KEY = "test-resend-key";
    globalThis.fetch = async () => new Response("provider echoed sensitive request data", { status: 422 });
    logEntries.length = 0;

    for (const send of senders) {
      await assert.rejects(send, /Email provider rejected/);
    }

    const logs = logEntries.join("\n");
    assert.match(logs, /email_delivery_rejected/);
    assert.match(logs, /422/);
    assert.doesNotMatch(logs, /reset-secret|invite-secret|731942|learner@example\.com|provider echoed sensitive request data/);
  } finally {
    env.RESEND_API_KEY = originalApiKey;
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    console.info = originalConsoleInfo;
  }
});

test("email delivery sends reset, verification, and invitation messages through the provider", async () => {
  const originalApiKey = env.RESEND_API_KEY;
  const originalFetch = globalThis.fetch;
  const requests: Array<{ authorization: string | null; body: string }> = [];
  env.RESEND_API_KEY = "test-resend-key";
  globalThis.fetch = async (_input, init) => {
    const headers = new Headers(init?.headers);
    requests.push({
      authorization: headers.get("Authorization"),
      body: String(init?.body),
    });
    return new Response(null, { status: 200 });
  };

  try {
    await sendPasswordResetEmail("learner@example.com", "https://courses.example/reset?token=reset-secret");
    await sendEmailVerificationCode("learner@example.com", "731942");
    assert.equal(await sendAdminInvitationEmail("admin@example.com", "https://courses.example/invite?token=invite-secret"), "sent");

    assert.equal(requests.length, 3);
    assert.ok(requests.every((request) => request.authorization === "Bearer test-resend-key"));
    assert.match(requests[0].body, /reset-secret/);
    assert.match(requests[1].body, /731942/);
    assert.match(requests[2].body, /invite-secret/);
  } finally {
    env.RESEND_API_KEY = originalApiKey;
    globalThis.fetch = originalFetch;
  }
});
