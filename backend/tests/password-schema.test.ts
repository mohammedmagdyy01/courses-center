import assert from "node:assert/strict";
import { test } from "node:test";
import { strongPasswordSchema } from "../src/modules/auth/password.js";
import { changePasswordSchema } from "../src/modules/auth/auth.schemas.js";
import {
  confirmTrainerPayoutSchema,
  createPaymentSchema,
  disputeTrainerPayoutSchema,
  refundPaymentSchema,
  resolveTrainerPayoutDisputeSchema,
  reviewPaymentSchema,
} from "../src/modules/payments/payments.schemas.js";
import { updateProgressSchema } from "../src/modules/progress/progress.schemas.js";
import { notificationIdSchema } from "../src/modules/notifications/notifications.schemas.js";
import { Prisma } from "@prisma/client";
import { calculatePaymentSplit } from "../src/modules/payments/payment-split.js";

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

test("accepts a payment submission to a platform collection account", () => {
  assert.equal(
    createPaymentSchema.safeParse({
      enrollmentId: "enrollment-id",
      platformPaymentAccountId: "platform-account-id",
      method: "BANK_TRANSFER",
      transactionRef: "TX-123456",
      proofUrl: "https://res.cloudinary.com/demo/image/upload/proof.jpg",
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

test("splits verified payment amounts using the snapshotted platform commission", () => {
  const split = calculatePaymentSplit(new Prisma.Decimal("100.00"), new Prisma.Decimal("15"));

  assert.equal(split.platformAmount.toFixed(2), "15.00");
  assert.equal(split.trainerNetAmount.toFixed(2), "85.00");
});

test("requires explicit trainer confirmation before marking a payout received", () => {
  assert.equal(confirmTrainerPayoutSchema.safeParse({ confirmed: true }).success, true);
  assert.equal(confirmTrainerPayoutSchema.safeParse({ confirmed: false }).success, false);
});

test("requires a useful explanation to dispute a trainer payout", () => {
  assert.equal(disputeTrainerPayoutSchema.safeParse({ disputeNote: "The transfer is missing from my account." }).success, true);
  assert.equal(disputeTrainerPayoutSchema.safeParse({ disputeNote: "No" }).success, false);
});

test("requires a resolution and explanation for an admin payout decision", () => {
  assert.equal(resolveTrainerPayoutDisputeSchema.safeParse({
    resolution: "CANCELLED",
    resolutionNote: "Bank trace confirms the transfer was returned.",
  }).success, true);
  assert.equal(resolveTrainerPayoutDisputeSchema.safeParse({
    resolution: "CONFIRMED",
    resolutionNote: "",
  }).success, false);
});

test("requires a sent refund reference, reason, and admin confirmation", () => {
  assert.equal(refundPaymentSchema.safeParse({
    refundReference: "REF-123456",
    reason: "Refund sent after student cancellation.",
    refundSent: true,
  }).success, true);
  assert.equal(refundPaymentSchema.safeParse({
    refundReference: "REF-123456",
    reason: "Short",
    refundSent: false,
  }).success, false);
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
