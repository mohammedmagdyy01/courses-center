import assert from "node:assert/strict";
import { Prisma, UserRole, type PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { CoursesRepository } from "../src/modules/courses/courses.repository.js";
import { CoursesService } from "../src/modules/courses/courses.service.js";
import { PaymentsService } from "../src/modules/payments/payments.service.js";
import { PaymentsRepository } from "../src/modules/payments/payments.repository.js";
import { NotificationsService } from "../src/modules/notifications/notifications.service.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";
import { AppError } from "../src/utils/app-error.js";
import {
  fingerprintPaymentProof,
  readPaymentProofToken,
} from "../src/modules/payments/payment-proof.js";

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
    proofFingerprint: null,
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
      return {
        proofUrl: input.proofUrl,
        proofPublicId: input.proofPublicId,
        proofFingerprint: input.proofFingerprint,
      };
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
  const uploadedBytes = Buffer.from("synthetic image");
  const proofFingerprint = fingerprintPaymentProof(uploadedBytes);
  const proof = await service.uploadProof(uploader, {
    mimetype: "image/png",
    buffer: uploadedBytes,
  });

  assert.equal(proof.proofUrl, proofUrl);
  assert.equal(typeof proof.proofToken, "string");
  assert.equal(proof.proofToken.includes(proofFingerprint), false);
  const decodedProof = readPaymentProofToken(uploader.sub, proof.proofToken);
  assert.equal(decodedProof.proofUrl, proofUrl);
  assert.equal(decodedProof.proofFingerprint, proofFingerprint);
  assert.equal(decodedProof.proofPublicId, "asset-1");
  assert.ok(decodedProof.tokenId.length > 0);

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

  const payment = await service.create(uploader, {
    enrollmentId: "enrollment-1",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-123456",
    proofToken: proof.proofToken,
  });

  assert.equal(calls.paymentCreates.length, 1);
  assert.equal(calls.paymentCreates[0].proofUrl, proofUrl);
  assert.equal(calls.paymentCreates[0].proofPublicId, "asset-1");
  assert.equal(calls.paymentCreates[0].proofFingerprint, proofFingerprint);
  assert.equal("proofFingerprint" in payment, false);
});

function receiptSubmissionHarness() {
  const usedFingerprints = new Set<string>();
  const enrollmentOwners = new Map([
    ["enrollment-a", "student-a"],
    ["enrollment-b", "student-a"],
    ["enrollment-c", "student-b"],
  ]);
  const savedPayments: Array<Record<string, unknown>> = [];
  let uploadedAssetId = 0;
  const repository = {
    findEnrollmentById: async (id: string) => {
      const ownerId = enrollmentOwners.get(id);
      return ownerId
        ? {
            status: "PENDING_PAYMENT",
            user: { id: ownerId },
            course: { price: new Prisma.Decimal(100), trainerId: "trainer-1" },
          }
        : null;
    },
    findActivePlatformPaymentAccount: async () => ({
      id: "account-1",
      method: "BANK_TRANSFER",
      label: "Bank",
      value: "destination",
    }),
    getCommissionPercent: async () => new Prisma.Decimal(15),
    create: async (data: Record<string, unknown>) => {
      const fingerprint = data.proofFingerprint as string;
      if (usedFingerprints.has(fingerprint)) {
        throw new AppError(409, "This payment proof has already been used");
      }
      usedFingerprints.add(fingerprint);
      savedPayments.push(data);
      return {
        id: `payment-${savedPayments.length}`,
        ...data,
      };
    },
  };
  const storage = {
    uploadPaymentProof: async () => {
      uploadedAssetId += 1;
      return {
        proofId: `asset-${uploadedAssetId}`,
        proofUrl: `https://res.cloudinary.com/test/image/upload/asset-${uploadedAssetId}.jpg`,
      };
    },
    getSignedUrl: () => proofUrl,
  };
  const service = new PaymentsService(
    repository as unknown as PaymentsRepository,
    { create: async () => undefined } as unknown as NotificationsService,
    storage as unknown as VideoStorageService,
  );
  return { service, savedPayments };
}

test("the same bytes cannot back two payments after uploading twice by the same user", async () => {
  const { service, savedPayments } = receiptSubmissionHarness();
  const user = { sub: "student-a", role: UserRole.USER };
  const bytes = Buffer.from("receipt A");
  const firstProof = await service.uploadProof(user, { mimetype: "image/png", buffer: bytes });
  const secondProof = await service.uploadProof(user, { mimetype: "image/png", buffer: bytes });

  assert.notEqual(firstProof.proofToken, secondProof.proofToken);
  assert.equal(firstProof.proofUrl === secondProof.proofUrl, false);

  await service.create(user, {
    enrollmentId: "enrollment-a",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-FIRST-1",
    proofToken: firstProof.proofToken,
  });
  await assert.rejects(
    () => service.create(user, {
      enrollmentId: "enrollment-b",
      platformPaymentAccountId: "account-1",
      method: "BANK_TRANSFER",
      transactionRef: "TX-SECOND-1",
      proofToken: secondProof.proofToken,
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 409 &&
      error.message === "This payment proof has already been used",
  );

  assert.equal(savedPayments.length, 1);
});

test("the same receipt is rejected when a different user uploads it", async () => {
  const { service, savedPayments } = receiptSubmissionHarness();
  const bytes = Buffer.from("receipt shared by users");
  const proofA = await service.uploadProof(
    { sub: "student-a", role: UserRole.USER },
    { mimetype: "image/png", buffer: bytes },
  );
  const proofB = await service.uploadProof(
    { sub: "student-b", role: UserRole.USER },
    { mimetype: "image/png", buffer: bytes },
  );
  assert.notEqual(proofA.proofToken, proofB.proofToken);

  await service.create({ sub: "student-a", role: UserRole.USER }, {
    enrollmentId: "enrollment-a",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-FIRST-2",
    proofToken: proofA.proofToken,
  });
  await assert.rejects(
    () => service.create({ sub: "student-b", role: UserRole.USER }, {
      enrollmentId: "enrollment-c",
      platformPaymentAccountId: "account-1",
      method: "BANK_TRANSFER",
      transactionRef: "TX-SECOND-2",
      proofToken: proofB.proofToken,
    }),
    (error: unknown) => error instanceof AppError && error.statusCode === 409,
  );
  assert.equal(savedPayments.length, 1);
});

test("different receipt bytes are accepted as distinct proof material", async () => {
  const { service, savedPayments } = receiptSubmissionHarness();
  const user = { sub: "student-a", role: UserRole.USER };
  const proofA = await service.uploadProof(user, {
    mimetype: "image/png",
    buffer: Buffer.from("receipt A"),
  });
  const proofB = await service.uploadProof(user, {
    mimetype: "image/png",
    buffer: Buffer.from("receipt B"),
  });

  await service.create(user, {
    enrollmentId: "enrollment-a",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-DIFF-1",
    proofToken: proofA.proofToken,
  });
  await service.create(user, {
    enrollmentId: "enrollment-b",
    platformPaymentAccountId: "account-1",
    method: "BANK_TRANSFER",
    transactionRef: "TX-DIFF-2",
    proofToken: proofB.proofToken,
  });
  assert.equal(savedPayments[0].proofPublicId, "asset-1");
  assert.equal(savedPayments[1].proofPublicId, "asset-2");
  assert.equal(savedPayments.length, 2);
  assert.notEqual(savedPayments[0].proofFingerprint, savedPayments[1].proofFingerprint);
});

test("admin payment details refresh the signed receipt URL from the persisted proof ID", async () => {
  const signedIds: string[] = [];
  const payment = {
    id: "payment-1",
    proofUrl: "https://expired.example.test/receipt",
    proofPublicId: "asset-1",
    proofFingerprint: "private-fingerprint",
    enrollment: { user: { id: "student-1" }, course: { trainerId: "trainer-1" } },
  };
  const service = new PaymentsService(
    {
      findById: async () => payment,
    } as unknown as PaymentsRepository,
    {} as NotificationsService,
    {
      getSignedUrl: (proofId: string) => {
        signedIds.push(proofId);
        return "https://fresh.example.test/receipt";
      },
    } as unknown as VideoStorageService,
  );

  const result = await service.getById("payment-1", { sub: "admin-1", role: UserRole.ADMIN });

  assert.deepEqual(signedIds, ["asset-1"]);
  assert.equal(result.proofUrl, "https://fresh.example.test/receipt");
  assert.equal("proofFingerprint" in result, false);
});

test("legacy payments without fingerprints remain reviewable", async () => {
  const { calls, service } = paymentServiceHarness();
  const reviewed = await service.review(
    "payment-1",
    { sub: "admin-2", role: UserRole.ADMIN },
    { status: "VERIFIED" },
  );

  assert.equal(calls.reviewCalls, 1);
  assert.equal("proofFingerprint" in reviewed, false);
});

test("payment review persists status activation and notification in one transaction", async () => {
  const notifications: unknown[] = [];
  const transaction = {
    payment: {
      findUnique: async () => ({
        enrollmentId: "enrollment-1",
        enrollment: { userId: "student-1" },
      }),
      updateMany: async () => ({ count: 1 }),
      findUniqueOrThrow: async () => ({
        id: "payment-1",
        status: "VERIFIED",
        enrollment: {
          user: { id: "student-1" },
          course: { trainerId: "trainer-1" },
        },
      }),
    },
    enrollment: {
      update: async () => ({ id: "enrollment-1", status: "ACTIVE" }),
    },
    notification: {
      create: async ({ data }: { data: unknown }) => {
        notifications.push(data);
        return data;
      },
    },
  };
  const database = {
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const repository = new PaymentsRepository(database);

  await repository.review("payment-1", "VERIFIED", null);

  assert.equal(notifications.length, 1);
  assert.deepEqual(notifications[0], {
    userId: "student-1",
    type: "PAYMENT_VERIFIED",
    title: "Payment verified",
    message: "Your payment was verified and your enrollment is now active.",
  });
});

test("database uniqueness rejects concurrent payments using the same receipt fingerprint", async () => {
  const insertedFingerprints = new Set<string>();
  const transaction = {
    enrollment: {
      findUnique: async () => ({ userId: "student-a", status: "PENDING_PAYMENT" }),
    },
    payment: {
      findFirst: async () => null,
      findUnique: async () => null,
      create: async ({ data }: { data: { proofFingerprint: string } }) => {
        if (insertedFingerprints.has(data.proofFingerprint)) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "test",
            meta: { target: ["proofFingerprint"] },
          });
        }
        insertedFingerprints.add(data.proofFingerprint);
        return { ...data };
      },
    },
  };
  const database = {
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as PrismaClient;
  const repository = new PaymentsRepository(database);
  const createData = {
    userId: "student-a",
    proofTokenId: "token-id",
    proofFingerprint: fingerprintPaymentProof(Buffer.from("same bytes")),
    enrollmentId: "enrollment-a",
    platformPaymentAccountId: "account-1",
    platformAccountLabel: "Bank",
    platformAccountValue: "destination",
    platformPaymentMethod: "BANK_TRANSFER" as const,
    amount: new Prisma.Decimal(100),
    commissionPercent: new Prisma.Decimal(15),
    platformAmount: new Prisma.Decimal(15),
    trainerNetAmount: new Prisma.Decimal(85),
    method: "BANK_TRANSFER" as const,
    transactionRef: "TX-CONCURRENT",
  };

  const results = await Promise.allSettled([
    repository.create(createData),
    repository.create({ ...createData, proofTokenId: "another-token", transactionRef: "TX-CONCURRENT-2" }),
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const rejected = results.find((result) => result.status === "rejected");
  assert.ok(rejected && rejected.status === "rejected");
  assert.ok(rejected.reason instanceof AppError);
  assert.equal(rejected.reason.statusCode, 409);
  assert.equal(rejected.reason.message, "This payment proof has already been used");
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
