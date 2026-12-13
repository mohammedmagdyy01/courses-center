import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { env } from "../src/config/env.js";
import type { EmailMessage } from "../src/modules/email/email-provider.js";
import { EmailService } from "../src/modules/email/email.service.js";
import { ResendProvider } from "../src/modules/email/resend.provider.js";

test("production configuration requires Resend and a non-default sender address", () => {
  const envModuleUrl = new URL("../src/config/env.js", import.meta.url).href;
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
  const missingEmailConfiguration: NodeJS.ProcessEnv = { ...baseEnv, EMAIL_FROM: "courses@example.com" };
  delete missingEmailConfiguration.RESEND_API_KEY;
  const invalidConfiguration = spawnSync(process.execPath, ["--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: missingEmailConfiguration,
  });
  const invalidOutput = `${invalidConfiguration.stdout}${invalidConfiguration.stderr}`;

  assert.notEqual(invalidConfiguration.status, 0);
  assert.match(invalidOutput, /RESEND_API_KEY is required in production/);

  const invalidSenderConfiguration = spawnSync(process.execPath, ["--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: {
      ...baseEnv,
      RESEND_API_KEY: "test-resend-key",
      EMAIL_FROM: "onboarding@resend.dev",
    },
  });
  assert.notEqual(invalidSenderConfiguration.status, 0);
  assert.match(
    `${invalidSenderConfiguration.stdout}${invalidSenderConfiguration.stderr}`,
    /EMAIL_FROM must use a verified sender address in production/,
  );

  const validConfiguration = spawnSync(process.execPath, ["--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: { ...baseEnv, RESEND_API_KEY: "test-resend-key", EMAIL_FROM: "courses@example.com" },
  });

  assert.equal(validConfiguration.status, 0, validConfiguration.stderr);

  const verificationDisabledNoResendEnv: NodeJS.ProcessEnv = {
    ...baseEnv,
    REQUIRE_EMAIL_VERIFICATION: "false",
  };
  delete verificationDisabledNoResendEnv.RESEND_API_KEY;
  delete verificationDisabledNoResendEnv.EMAIL_FROM;
  const verificationDisabledNoResend = spawnSync(process.execPath, ["--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: verificationDisabledNoResendEnv,
  });
  assert.equal(verificationDisabledNoResend.status, 0, verificationDisabledNoResend.stderr);

  const verificationDisabledWithInvalidSender = spawnSync(process.execPath, ["--input-type=module", "-e", bootstrap], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: {
      ...baseEnv,
      REQUIRE_EMAIL_VERIFICATION: "false",
      RESEND_API_KEY: "test-resend-key",
      EMAIL_FROM: "onboarding@resend.dev",
    },
  });
  assert.notEqual(verificationDisabledWithInvalidSender.status, 0);
  assert.match(
    `${verificationDisabledWithInvalidSender.stdout}${verificationDisabledWithInvalidSender.stderr}`,
    /EMAIL_FROM must use a verified sender address in production/,
  );
});

test("Resend provider reports missing configuration and rejections without logging message data", async () => {
  const originalApiKey = env.RESEND_API_KEY;
  const originalFrom = env.EMAIL_FROM;
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const logEntries: string[] = [];
  const resetUrl = "https://courses.example/reset-password?token=reset-secret";
  const provider = new ResendProvider();
  const message: EmailMessage = {
    to: "learner@example.com",
    subject: "Reset your Courses Center password",
    text: `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}`,
    type: "password_reset",
  };

  console.error = (...values: unknown[]) => logEntries.push(values.join(" "));

  try {
    env.RESEND_API_KEY = undefined;
    await assert.rejects(provider.send(message), /Email delivery is not configured/);
    assert.match(logEntries.join("\n"), /email_delivery_not_configured/);
    assert.doesNotMatch(logEntries.join("\n"), /reset-secret|learner@example\.com/);

    env.RESEND_API_KEY = "test-resend-key";
    globalThis.fetch = async () => new Response("provider echoed sensitive request data", { status: 422 });
    logEntries.length = 0;
    await assert.rejects(provider.send(message), /Email provider rejected password_reset email \(422\)/);

    const logs = logEntries.join("\n");
    assert.match(logs, /email_delivery_rejected/);
    assert.match(logs, /422/);
    assert.doesNotMatch(logs, /reset-secret|learner@example\.com|provider echoed sensitive request data/);
  } finally {
    env.RESEND_API_KEY = originalApiKey;
    env.EMAIL_FROM = originalFrom;
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});

test("Resend provider sends the configured sender and provider-neutral message in its request", async () => {
  const originalApiKey = env.RESEND_API_KEY;
  const originalFrom = env.EMAIL_FROM;
  const originalFetch = globalThis.fetch;
  let request: {
    url: string;
    method: string | undefined;
    authorization: string | null;
    contentType: string | null;
    body: string;
  } | undefined;
  env.RESEND_API_KEY = "test-resend-key";
  env.EMAIL_FROM = "courses@example.test";
  globalThis.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    request = {
      url: String(input),
      method: init?.method,
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
      body: String(init?.body),
    };
    return new Response(null, { status: 202 });
  };

  try {
    await new ResendProvider().send({
      to: "learner@example.com",
      subject: "Reset your Courses Center password",
      text: "Reset message",
      type: "password_reset",
    });

    assert.deepEqual(request, {
      url: "https://api.resend.com/emails",
      method: "POST",
      authorization: "Bearer test-resend-key",
      contentType: "application/json",
      body: JSON.stringify({
        from: "courses@example.test",
        to: ["learner@example.com"],
        subject: "Reset your Courses Center password",
        text: "Reset message",
      }),
    });
  } finally {
    env.RESEND_API_KEY = originalApiKey;
    env.EMAIL_FROM = originalFrom;
    globalThis.fetch = originalFetch;
  }
});

test("EmailService delegates the existing templates through the provider-neutral contract", async () => {
  const messages: EmailMessage[] = [];
  const service = new EmailService({
    send: async (message) => {
      messages.push(message);
    },
  });

  await service.sendPasswordResetEmail("learner@example.com", "https://courses.example/reset?token=reset-secret");
  await service.sendEmailVerificationCode("learner@example.com", "731942");
  assert.equal(
    await service.sendAdminInvitationEmail("admin@example.com", "https://courses.example/invite?token=invite-secret"),
    "sent",
  );

  assert.deepEqual(messages, [
    {
      to: "learner@example.com",
      subject: "Reset your Courses Center password",
      text: "Use this link to reset your password. It expires in 30 minutes:\n\nhttps://courses.example/reset?token=reset-secret",
      type: "password_reset",
    },
    {
      to: "learner@example.com",
      subject: "Verify your Courses Center email",
      text: "Your Courses Center verification code is 731942. It expires in 10 minutes.",
      type: "email_verification",
    },
    {
      to: "admin@example.com",
      subject: "Your Courses Center admin invitation",
      text: "You have been invited to become a Courses Center administrator. Accept the invitation and set your password within 24 hours:\n\nhttps://courses.example/invite?token=invite-secret",
      type: "admin_invitation",
    },
  ]);
});
