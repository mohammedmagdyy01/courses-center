import assert from "node:assert/strict";
import { Prisma, UserRole } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { AppError } from "../src/utils/app-error.js";
import { retrySerializableTransaction } from "../src/infrastructure/prisma/prisma-transaction-retry.js";
import { PaymentsRepository } from "../src/modules/payments/payments.repository.js";
import { PaymentsService } from "../src/modules/payments/payments.service.js";
import {
  createPaymentProofToken,
  fingerprintPaymentProof,
} from "../src/modules/payments/payment-proof.js";
import { NotificationsService } from "../src/modules/notifications/notifications.service.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("Synthetic Prisma transaction error", {
    code,
    clientVersion: "test",
  });
}

test("retries P2034 once and returns a successful transaction result", async () => {
  let attempts = 0;
  const delays: number[] = [];
  const result = await retrySerializableTransaction(async () => {
    attempts += 1;
    if (attempts === 1) throw prismaError("P2034");
    return "committed";
  }, {
    sleep: async (milliseconds) => { delays.push(milliseconds); },
    random: () => 0,
  });

  assert.equal(result, "committed");
  assert.equal(attempts, 2);
  assert.deepEqual(delays, [25]);
});

test("exhausts exactly three attempts and returns a sanitized 503", async () => {
  let attempts = 0;
  const delays: number[] = [];

  await assert.rejects(
    () => retrySerializableTransaction(async () => {
      attempts += 1;
      throw prismaError("P2034");
    }, {
      sleep: async (milliseconds) => { delays.push(milliseconds); },
      random: () => 0,
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 503 &&
      error.message === "Transaction temporarily unavailable; please retry",
  );

  assert.equal(attempts, 3);
  assert.deepEqual(delays, [25, 50]);
});

test("does not retry P2002 or arbitrary errors", async () => {
  for (const error of [prismaError("P2002"), new Error("Synthetic non-retryable error")]) {
    let attempts = 0;
    const delays: number[] = [];
    await assert.rejects(
      () => retrySerializableTransaction(async () => {
        attempts += 1;
        throw error;
      }, {
        sleep: async (milliseconds) => { delays.push(milliseconds); },
        random: () => 0,
      }),
      (caught: unknown) => caught === error,
    );
    assert.equal(attempts, 1);
    assert.deepEqual(delays, []);
  }
});

test("a successful first attempt has no delay and retries use exponential backoff with jitter", async () => {
  let successfulAttempts = 0;
  await retrySerializableTransaction(async () => {
    successfulAttempts += 1;
    return "first-attempt";
  }, {
    sleep: async () => { assert.fail("successful transactions must not wait"); },
    random: () => 0,
  });
  assert.equal(successfulAttempts, 1);

  let retryAttempts = 0;
  const delays: number[] = [];
  const randomValues = [0, 0.5];
  await retrySerializableTransaction(async () => {
    retryAttempts += 1;
    if (retryAttempts < 3) throw prismaError("P2034");
    return "retried";
  }, {
    sleep: async (milliseconds) => { delays.push(milliseconds); },
    random: () => randomValues.shift() ?? 0,
  });

  assert.equal(retryAttempts, 3);
  assert.deepEqual(delays, [25, 62]);
});

function mockNotifications(calls: unknown[]) {
  return {
    create: async (input: unknown) => {
      calls.push(input);
      return {};
    },
  } as unknown as NotificationsService;
}

function createPaymentsService(database: object, notifications: NotificationsService) {
  const repository = new PaymentsRepository(database as unknown as PrismaClient);
  return new PaymentsService(repository, notifications, new VideoStorageService());
}

test("payout retries the database transaction with the same reference and notifies once", async () => {
  let transactionAttempts = 0;
  let aggregateCalls = 0;
  let committedPayouts = 0;
  const isolationLevels: Array<Prisma.TransactionIsolationLevel | undefined> = [];
  const transferReferences: string[] = [];
  const notifications: unknown[] = [];
  const transaction = {
    payment: {
      aggregate: async () => {
        aggregateCalls += 1;
        return { _sum: { trainerNetAmount: aggregateCalls % 2 === 1 ? new Prisma.Decimal(100) : new Prisma.Decimal(0) } };
      },
    },
    trainerPayout: {
      aggregate: async () => ({ _sum: { amount: new Prisma.Decimal(0) } }),
      create: async ({ data }: { data: { trainerId: string; amount: Prisma.Decimal; transferReference: string } }) => {
        transferReferences.push(data.transferReference);
        return {
          id: "payout-test",
          trainerId: data.trainerId,
          amount: data.amount,
          transferReference: data.transferReference,
          trainer: { id: data.trainerId, name: "Test Trainer", email: "trainer@example.test" },
        };
      },
    },
    trainerPaymentAccount: {
      findFirst: async () => ({
        id: "account-test",
        label: "Test account",
        value: "test-destination",
        method: "BANK_TRANSFER",
      }),
    },
  } as unknown as Prisma.TransactionClient;
  const database = {
    $transaction: async (
      callback: (client: Prisma.TransactionClient) => Promise<unknown>,
      options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) => {
      transactionAttempts += 1;
      isolationLevels.push(options?.isolationLevel);
      const result = await callback(transaction);
      if (transactionAttempts === 1) throw prismaError("P2034");
      committedPayouts += 1;
      return result;
    },
  } as unknown as PrismaClient;
  const service = createPaymentsService(database, mockNotifications(notifications));

  await service.createTrainerPayout({
    trainerId: "trainer-test",
    payoutAccountId: "account-test",
    amount: 10,
    transferReference: "PAYOUT-RETRY-TEST",
  }, "admin-test");

  assert.equal(transactionAttempts, 2);
  assert.deepEqual(isolationLevels, [
    Prisma.TransactionIsolationLevel.Serializable,
    Prisma.TransactionIsolationLevel.Serializable,
  ]);
  assert.deepEqual(transferReferences, ["PAYOUT-RETRY-TEST", "PAYOUT-RETRY-TEST"]);
  assert.equal(committedPayouts, 1);
  assert.equal(notifications.length, 1);
});

function paymentCreationDatabase(options: {
  pending?: boolean;
  conflictEveryAttempt?: boolean;
  transactionEnrollmentStatus?: string;
}) {
  let transactionAttempts = 0;
  const isolationLevels: Array<Prisma.TransactionIsolationLevel | undefined> = [];
  const transactionReferences: string[] = [];
  const consumedProofKeys = new Set<string>();
  let stagedProofKeys: string[] = [];
  const transaction = {
    enrollment: {
      findUnique: async () => ({
        userId: "user-test",
        status: options.transactionEnrollmentStatus ?? "PENDING_PAYMENT",
      }),
    },
    payment: {
      findFirst: async () => options.pending ? { id: "existing-payment" } : null,
      findUnique: async ({ where }: { where: { proofTokenId?: string; proofFingerprint?: string } }) =>
        (where.proofTokenId ?? where.proofFingerprint) &&
          consumedProofKeys.has(where.proofTokenId ?? where.proofFingerprint ?? "")
          ? { id: "existing-proof-payment" }
          : null,
      create: async ({ data }: {
        data: { transactionRef: string; proofTokenId: string; proofFingerprint: string };
      }) => {
        transactionReferences.push(data.transactionRef);
        stagedProofKeys.push(data.proofTokenId, data.proofFingerprint);
        return { id: "created-payment" };
      },
    },
  } as unknown as Prisma.TransactionClient;
  const database = {
    enrollment: {
      findUnique: async () => ({
        status: "PENDING_PAYMENT",
        user: { id: "user-test" },
        course: { price: new Prisma.Decimal(100), trainerId: "trainer-test" },
      }),
    },
    platformPaymentAccount: {
      findFirst: async () => ({
        id: "platform-account-test",
        method: "BANK_TRANSFER",
        label: "Test platform account",
        value: "test-collection-destination",
      }),
    },
    platformSettings: {
      findUnique: async () => ({ commissionPercent: new Prisma.Decimal(15) }),
    },
    $transaction: async (
      callback: (client: Prisma.TransactionClient) => Promise<unknown>,
      transactionOptions?: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) => {
      transactionAttempts += 1;
      isolationLevels.push(transactionOptions?.isolationLevel);
      stagedProofKeys = [];
      const result = await callback(transaction);
      if (options.conflictEveryAttempt) throw prismaError("P2034");
      stagedProofKeys.forEach((key) => consumedProofKeys.add(key));
      return result;
    },
  } as unknown as PrismaClient;
  return { database, isolationLevels, transactionReferences, get transactionAttempts() { return transactionAttempts; } };
}

const paymentInput = {
  enrollmentId: "enrollment-test",
  platformPaymentAccountId: "platform-account-test",
  method: "BANK_TRANSFER" as const,
  transactionRef: "PAYMENT-RETRY-TEST",
  proofToken: createPaymentProofToken(
    "user-test",
    "https://res.cloudinary.com/test/image/upload/proof.jpg",
    fingerprintPaymentProof(Buffer.from("retry test receipt")),
  ),
};

test("payment creation maps exhausted P2034 retries to 503, not pending-payment conflict", async () => {
  const harness = paymentCreationDatabase({ conflictEveryAttempt: true });
  const service = createPaymentsService(harness.database, mockNotifications([]));

  await assert.rejects(
    () => service.create({ sub: "user-test", role: UserRole.USER }, paymentInput),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 503 &&
      !error.message.includes("already has a pending payment"),
  );

  assert.equal(harness.transactionAttempts, 3);
  assert.deepEqual(harness.isolationLevels, Array(3).fill(Prisma.TransactionIsolationLevel.Serializable));
  assert.deepEqual(harness.transactionReferences, Array(3).fill("PAYMENT-RETRY-TEST"));
});

test("actual pending-payment conflicts retain their 409 response", async () => {
  const harness = paymentCreationDatabase({ pending: true });
  const service = createPaymentsService(harness.database, mockNotifications([]));

  await assert.rejects(
    () => service.create({ sub: "user-test", role: UserRole.USER }, paymentInput),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 409 &&
      error.message === "This enrollment already has a pending payment",
  );

  assert.equal(harness.transactionAttempts, 1);
  assert.deepEqual(harness.transactionReferences, []);
});

test("a proof token can create only one payment, even across different enrollments", async () => {
  const harness = paymentCreationDatabase({});
  const service = createPaymentsService(harness.database, mockNotifications([]));

  await service.create({ sub: "user-test", role: UserRole.USER }, paymentInput);

  await assert.rejects(
    () => service.create({ sub: "user-test", role: UserRole.USER }, {
      ...paymentInput,
      enrollmentId: "another-enrollment",
      transactionRef: "PAYMENT-REPLAY-TEST",
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 409 &&
      error.message === "This payment proof has already been used",
  );

  assert.equal(harness.transactionAttempts, 2);
  assert.deepEqual(harness.transactionReferences, ["PAYMENT-RETRY-TEST"]);
});

test("payment creation rechecks enrollment status inside the transaction", async () => {
  const harness = paymentCreationDatabase({ transactionEnrollmentStatus: "ACTIVE" });
  const service = createPaymentsService(harness.database, mockNotifications([]));

  await assert.rejects(
    () => service.create({ sub: "user-test", role: UserRole.USER }, paymentInput),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 409 &&
      error.message === "This enrollment is not waiting for payment",
  );

  assert.equal(harness.transactionAttempts, 1);
  assert.deepEqual(harness.transactionReferences, []);
});

test("refund transaction retry commits once and runs post-commit notifications once", async () => {
  let transactionAttempts = 0;
  let refundInsertAttempts = 0;
  let committedRefunds = 0;
  const isolationLevels: Array<Prisma.TransactionIsolationLevel | undefined> = [];
  const refundReferences: string[] = [];
  const notifications: unknown[] = [];
  const verifiedPayment = {
    id: "payment-test",
    status: "VERIFIED",
    amount: new Prisma.Decimal(100),
    trainerNetAmount: new Prisma.Decimal(85),
    platformAmount: new Prisma.Decimal(15),
    enrollmentId: "enrollment-test",
    enrollment: {
      user: { id: "user-test" },
      course: { trainerId: "trainer-test" },
    },
  };
  const refundedPayment = { ...verifiedPayment, status: "REFUNDED" };
  const transaction = {
    payment: {
      findUnique: async () => verifiedPayment,
      updateMany: async () => ({ count: 1 }),
      findUniqueOrThrow: async () => refundedPayment,
    },
    paymentRefund: {
      create: async ({ data }: { data: { refundReference: string } }) => {
        refundInsertAttempts += 1;
        refundReferences.push(data.refundReference);
        return {
          id: "refund-test",
          amount: new Prisma.Decimal(100),
          refundReference: data.refundReference,
        };
      },
    },
    enrollment: {
      update: async () => ({ id: "enrollment-test", status: "CANCELLED" }),
    },
  } as unknown as Prisma.TransactionClient;
  const database = {
    $transaction: async (
      callback: (client: Prisma.TransactionClient) => Promise<unknown>,
      options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
    ) => {
      transactionAttempts += 1;
      isolationLevels.push(options?.isolationLevel);
      const result = await callback(transaction);
      if (transactionAttempts === 1) throw prismaError("P2034");
      committedRefunds += 1;
      return result;
    },
  } as unknown as PrismaClient;
  const service = createPaymentsService(database, mockNotifications(notifications));

  await service.refundVerifiedPayment("payment-test", { sub: "admin-test", role: UserRole.ADMIN }, {
    refundReference: "REFUND-RETRY-TEST",
    reason: "Synthetic approved refund for test.",
    refundSent: true,
  });

  assert.equal(transactionAttempts, 2);
  assert.deepEqual(isolationLevels, [
    Prisma.TransactionIsolationLevel.Serializable,
    Prisma.TransactionIsolationLevel.Serializable,
  ]);
  assert.equal(refundInsertAttempts, 2);
  assert.deepEqual(refundReferences, ["REFUND-RETRY-TEST", "REFUND-RETRY-TEST"]);
  assert.equal(committedRefunds, 1);
  assert.equal(notifications.length, 2);
});
