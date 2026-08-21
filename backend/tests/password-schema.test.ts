import assert from "node:assert/strict";
import { test } from "node:test";
import { strongPasswordSchema } from "../src/modules/auth/password.js";
import { changePasswordSchema } from "../src/modules/auth/auth.schemas.js";
import { createPaymentSchema, reviewPaymentSchema } from "../src/modules/payments/payments.schemas.js";
import { updateProgressSchema } from "../src/modules/progress/progress.schemas.js";
import { notificationIdSchema } from "../src/modules/notifications/notifications.schemas.js";

test("rejects a password without an uppercase letter", () => {
  assert.equal(strongPasswordSchema.safeParse("password123!").success, false);
});

test("rejects a password without a number", () => {
  assert.equal(strongPasswordSchema.safeParse("Password!").success, false);
});

test("rejects a password without a special character", () => {
  assert.equal(strongPasswordSchema.safeParse("Password123").success, false);
});

test("accepts a strong password", () => {
  assert.equal(strongPasswordSchema.safeParse("Password123!").success, true);
});

test("accepts a manual payment submission", () => {
  assert.equal(
    createPaymentSchema.safeParse({
      enrollmentId: "enrollment-id",
      transactionRef: "TX-123456",
      proofUrl: "https://example.com/proof.jpg",
    }).success,
    true,
  );
});

test("accepts payment review decisions", () => {
  assert.equal(reviewPaymentSchema.safeParse({ status: "VERIFIED" }).success, true);
  assert.equal(
    reviewPaymentSchema.safeParse({ status: "REJECTED", rejectionReason: "Unclear receipt" }).success,
    true,
  );
});

test("accepts lesson progress updates", () => {
  assert.equal(updateProgressSchema.safeParse({ completed: true }).success, true);
  assert.equal(updateProgressSchema.safeParse({ completed: "yes" }).success, false);
});

test("validates notification identifiers", () => {
  assert.equal(notificationIdSchema.safeParse({ id: "notification-id" }).success, true);
  assert.equal(notificationIdSchema.safeParse({ id: "" }).success, false);
});

test("requires a different strong password when changing password", () => {
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "Password123!",
      newPassword: "NewPassword123!",
    }).success,
    true,
  );
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "Password123!",
      newPassword: "Password123!",
    }).success,
    false,
  );
});
