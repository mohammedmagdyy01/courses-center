import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { Prisma, UserRole } from "@prisma/client";
import { test } from "node:test";
import { env } from "../src/config/env.js";
import { CoursesRepository } from "../src/modules/courses/courses.repository.js";
import { CoursesService } from "../src/modules/courses/courses.service.js";
import { PaymentsService } from "../src/modules/payments/payments.service.js";
import { PaymentsRepository } from "../src/modules/payments/payments.repository.js";
import { NotificationsService } from "../src/modules/notifications/notifications.service.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";
import { AppError } from "../src/utils/app-error.js";
import { readPaymentProofToken } from "../src/modules/payments/payment-proof.js";

const proofUrl = "https://res.cloudinary.com/test/image/upload/authenticated-proof.jpg";

function paymentServiceHarness() {
  const calls = {
    enrollmentLookups: 0,
    paymentCreates: [] as Array<Record<string, unknown>>,
    reviewCalls: 0,
    notifications: 0,
  };
  const pendingPayment = {
    id: "payment-1",
    status: "PENDING",
    proofUrl: null,
    proofPublicId: null,
    enrollment: {
      user: { id: "student-1" },
      course: { trainerId: "trainer-1" },
    },
  };
  const repository = {
    findEnrollmentById: async () => {
      calls.enrollmentLookups += 1;
      return {
        status: "PENDING_PAYMENT",
        user: { id: "student-1" },
        course: { price: new Prisma.Decimal(100), trainerId: "trainer-1" },
      };
    },
    findActivePlatformPaymentAccount: async () => ({
      id: "account-1",
      method: "BANK_TRANSFER",
      label: "Bank",
      value: "destination",
    }),
    getCommissionPercent: async () => new Prisma.Decimal(15),
    create: async (input: Record<string, unknown>) => {
      calls.paymentCreates.push(input);
      return { proofUrl: input.proofUrl, proofPublicId: input.proofPublicId };
    },
    findById: async () => pendingPayment,
    review: async () => {
      calls.reviewCalls += 1;
      return pendingPayment;
    },
  };
  const notifications = {
    create: async () => {
      calls.notifications += 1;
      return {};
    },
  };
  const storage = {
    uploadPaymentProof: async () => ({ proofId: "asset-1", proofUrl }),
    getSignedUrl: () => proofUrl,
  };

  return {
    calls,
    service: new PaymentsService(
      repository as unknown as PaymentsRepository,
      notifications as unknown as NotificationsService,
      storage as unknown as VideoStorageService,
    ),
  };
}

test("course pricing rejects discounts above 50 percent even when called without DTO validation", async () => {
  let created = false;
  const repository = {
    findCategoryById: async () => ({ id: "category-1" }),
    findTrainerById: async () => ({ id: "trainer-1" }),
    create: async () => {
      created = true;
      return {};
    },
  };
  const service = new CoursesService(
    repository as unknown as CoursesRepository,
    { create: async () => undefined } as unknown as NotificationsService,
  );

  await assert.rejects(
    () => service.create(
      { sub: "trainer-1", role: UserRole.TRAINER },
      {
        title: "Course",
        price: 100,
        discountPercent: 51,
        categoryId: "category-1",
      },
    ),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(created, false);
});

test("payment proof receipts are platform-issued and bound to the uploading user", async () => {
  const { calls, service } = paymentServiceHarness();
  const uploader = { sub: "student-1", role: UserRole.USER };
  const proof = await service.uploadProof(uploader, {
    mimetype: "image/png",
    buffer: Buffer.from("synthetic image"),
  });

  assert.equal(proof.proofUrl, proofUrl);
  assert.equal(typeof proof.proofToken, "string");

  await assert.rejects(
    () => service.create(
      { sub: "student-2", role: UserRole.USER },
      {
        enrollmentId: "enrollment-1",
        platformPaymentAccountId: "account-1",
        method: "BANK_TRANSFER",
        transactionRef: "TX-123456",
        proofToken: proof.proofToken,
      },
    ),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(calls.enrollmentLookups, 0);
  assert.equal(calls.paymentCreates.length, 0);

  const tamperedToken = proof.proofToken.replace(/([^.]+)$/u, (signature) =>
    `${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`,
  );
  await assert.rejects(
    () => service.create(
      uploader,
      {
        enrollmentId: "enrollment-1",
        platformPaymentAccountId: "account-1",
        method: "BANK_TRANSFER",
        transactionRef: "TX-123457",
        proofToken: tamperedToken,
      },
    ),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(calls.enrollmentLookups, 0);

  await service.create(uploader, {
    enrollmentId: "enrollment-1",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-123456",
    proofToken: proof.proofToken,
  });

  assert.equal(calls.paymentCreates.length, 1);
  assert.equal(calls.paymentCreates[0].proofUrl, proofUrl);
  assert.equal(calls.paymentCreates[0].proofPublicId, null);
});

test("proof tokens issued before token IDs were added remain valid and get a stable consumption key", () => {
  const legacyToken = jwt.sign(
    {
      purpose: "payment-proof",
      userId: "student-1",
      proofUrl,
    },
    env.JWT_SECRET,
    {
      audience: "payment-proof",
      expiresIn: "1h",
      issuer: "courses-center",
    },
  );

  const firstRead = readPaymentProofToken("student-1", legacyToken);
  const secondRead = readPaymentProofToken("student-1", legacyToken);

  assert.equal(firstRead.proofUrl, proofUrl);
  assert.equal(firstRead.tokenId, createHash("sha256").update(legacyToken).digest("hex"));
  assert.equal(secondRead.tokenId, firstRead.tokenId);
});

test("Admins cannot review a payment tied to their own prior enrollment", async () => {
  const { calls, service } = paymentServiceHarness();

  await assert.rejects(
    () => service.review(
      "payment-1",
      { sub: "student-1", role: UserRole.ADMIN },
      { status: "VERIFIED" },
    ),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 403 &&
      error.message === "Admins cannot review their own payments",
  );

  assert.equal(calls.reviewCalls, 0);
  assert.equal(calls.notifications, 0);
});
