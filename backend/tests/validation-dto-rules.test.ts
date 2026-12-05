import assert from "node:assert/strict";
import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { Prisma } from "@prisma/client";
import { test } from "node:test";
import { ChangePasswordDto } from "../src/modules/auth/dto/change-password.dto.js";
import { RegisterDto } from "../src/modules/auth/dto/register.dto.js";
import { CreateCourseDto } from "../src/modules/courses/dto/create-course.dto.js";
import { UpdateCourseDto } from "../src/modules/courses/dto/update-course.dto.js";
import { ConfirmTrainerPayoutDto } from "../src/modules/payments/dto/confirm-trainer-payout.dto.js";
import { CreatePaymentDto } from "../src/modules/payments/dto/create-payment.dto.js";
import { DisputeTrainerPayoutDto } from "../src/modules/payments/dto/dispute-trainer-payout.dto.js";
import { RefundPaymentDto } from "../src/modules/payments/dto/refund-payment.dto.js";
import { ResolveTrainerPayoutDisputeDto } from "../src/modules/payments/dto/resolve-trainer-payout-dispute.dto.js";
import { ReviewPaymentDto } from "../src/modules/payments/dto/review-payment.dto.js";
import { UpdateProgressDto } from "../src/modules/progress/dto/update-progress.dto.js";
import { calculatePaymentSplit } from "../src/modules/payments/payment-split.js";

function isValid<T extends object>(dto: new () => T, input: object): boolean {
  return validateSync(plainToInstance(dto, input)).length === 0;
}

test("auth DTOs enforce strong and distinct passwords", () => {
  const registration = (password: string) => isValid(RegisterDto, {
    name: "Learner",
    email: "learner@example.test",
    password,
  });
  assert.equal(registration("password123!"), false);
  assert.equal(registration("Password!"), false);
  assert.equal(registration("Password123"), false);
  assert.equal(registration("Password123!"), true);

  assert.equal(isValid(ChangePasswordDto, {
    currentPassword: "Password123!",
    newPassword: "NewPassword123!",
  }), true);
  assert.equal(isValid(ChangePasswordDto, {
    currentPassword: "Password123!",
    newPassword: "Password123!",
  }), false);
});

test("payment DTOs enforce upload proof, review, refund, and payout constraints", () => {
  assert.equal(isValid(CreatePaymentDto, {
    enrollmentId: "enrollment-id",
    platformPaymentAccountId: "platform-account-id",
    method: "BANK_TRANSFER",
    transactionRef: "TX-123456",
    proofToken: "server-issued-proof-token",
  }), true);
  assert.equal(isValid(CreatePaymentDto, {
    enrollmentId: "enrollment-id",
    platformPaymentAccountId: "platform-account-id",
    transactionRef: "TX-123456",
    proofUrl: "https://res.cloudinary.com/demo/image/upload/unverified.jpg",
  }), false);

  assert.equal(isValid(ReviewPaymentDto, { status: "VERIFIED" }), true);
  assert.equal(isValid(ReviewPaymentDto, { status: "REJECTED", rejectionReason: "Unclear receipt" }), true);
  assert.equal(isValid(ConfirmTrainerPayoutDto, { confirmed: true }), true);
  assert.equal(isValid(ConfirmTrainerPayoutDto, { confirmed: false }), false);
  assert.equal(isValid(DisputeTrainerPayoutDto, {
    disputeNote: "The transfer is missing from my account.",
  }), true);
  assert.equal(isValid(DisputeTrainerPayoutDto, { disputeNote: "No" }), false);
  assert.equal(isValid(ResolveTrainerPayoutDisputeDto, {
    resolution: "CANCELLED",
    resolutionNote: "Bank trace confirms the transfer was returned.",
  }), true);
  assert.equal(isValid(ResolveTrainerPayoutDisputeDto, {
    resolution: "CONFIRMED",
    resolutionNote: "",
  }), false);
  assert.equal(isValid(RefundPaymentDto, {
    refundReference: "REF-123456",
    reason: "Refund sent after student cancellation.",
    refundSent: true,
  }), true);
  assert.equal(isValid(RefundPaymentDto, {
    refundReference: "REF-123456",
    reason: "Short",
    refundSent: false,
  }), false);
});

test("course DTOs enforce the maximum 50 percent discount", () => {
  const createCourse = (discountPercent: number) => isValid(CreateCourseDto, {
    title: "Course",
    price: 100,
    discountPercent,
    categoryId: "category-1",
  });
  const updateCourse = (discountPercent: number) => isValid(UpdateCourseDto, { discountPercent });

  assert.equal(createCourse(50), true);
  assert.equal(createCourse(51), false);
  assert.equal(createCourse(100), false);
  assert.equal(updateCourse(50), true);
  assert.equal(updateCourse(51), false);
  assert.equal(updateCourse(100), false);
});

test("progress DTOs validate completion state and payment splits retain their arithmetic", () => {
  assert.equal(isValid(UpdateProgressDto, { completed: true }), true);
  assert.equal(isValid(UpdateProgressDto, { completed: "yes" }), false);

  const split = calculatePaymentSplit(new Prisma.Decimal("100.00"), new Prisma.Decimal("15"));
  assert.equal(split.platformAmount.toFixed(2), "15.00");
  assert.equal(split.trainerNetAmount.toFixed(2), "85.00");
});
