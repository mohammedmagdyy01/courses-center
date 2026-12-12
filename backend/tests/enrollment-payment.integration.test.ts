import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import request from "supertest";
import { validateIntegrationTestDatabase } from "./integration-test-database-guard.js";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });

const databaseSettings = validateIntegrationTestDatabase(process.env);
process.env.DATABASE_URL = databaseSettings.databaseUrl;
process.env.DIRECT_URL = databaseSettings.directUrl;
delete process.env.RESEND_API_KEY;

const { createNestApplication } = await import("../src/nest/app.factory.js");
const app = await createNestApplication();
const { prisma } = await import("../src/infrastructure/prisma/prisma.client.js");
const { hashPassword } = await import("../src/modules/auth/password.js");
const {
  createPaymentProofToken,
  fingerprintPaymentProof,
} = await import("../src/modules/payments/payment-proof.js");

before(async () => {
  await app.listen(0, "127.0.0.1");
});

after(async () => {
  await app.close();
  await prisma.$disconnect();
});

test("runs login, enrollment, payment review, and lesson access flow", async () => {
    const suffix = randomUUID();
    const userEmail = `integration-user-${suffix}@example.com`;
    const secondUserEmail = `integration-second-user-${suffix}@example.com`;
    const trainerEmail = `integration-trainer-${suffix}@example.com`;
    const adminEmail = `integration-admin-${suffix}@example.com`;
    const password = "IntegrationPass123!";
    const courseTitle = `Integration course ${suffix}`;

    let trainer: Awaited<ReturnType<typeof prisma.user.create>> | undefined;
    let admin: Awaited<ReturnType<typeof prisma.user.create>> | undefined;
    let user: Awaited<ReturnType<typeof prisma.user.create>> | undefined;
    let secondUser: Awaited<ReturnType<typeof prisma.user.create>> | undefined;
    let category: Awaited<ReturnType<typeof prisma.category.create>> | undefined;
    let course: Awaited<ReturnType<typeof prisma.course.create>> | undefined;
    let lesson: Awaited<ReturnType<typeof prisma.lesson.create>> | undefined;
    let platformAccount: Awaited<ReturnType<typeof prisma.platformPaymentAccount.create>> | undefined;
    let originalSettings: Awaited<ReturnType<typeof prisma.platformSettings.findUnique>> | undefined;
    let originalSettingsCaptured = false;
    let trainerPayoutAccount: Awaited<ReturnType<typeof prisma.trainerPaymentAccount.create>> | undefined;

    try {
      trainer = await prisma.user.create({
        data: {
          name: "Integration Trainer",
          email: trainerEmail,
          passwordHash: await hashPassword(password),
          role: "TRAINER",
        },
      });
      admin = await prisma.user.create({
        data: {
          name: "Integration Admin",
          email: adminEmail,
          passwordHash: await hashPassword(password),
          role: "ADMIN",
        },
      });
      user = await prisma.user.create({
        data: {
          name: "Integration User",
          email: userEmail,
          passwordHash: await hashPassword(password),
          role: "USER",
        },
      });
      secondUser = await prisma.user.create({
        data: {
          name: "Integration Second User",
          email: secondUserEmail,
          passwordHash: await hashPassword(password),
          role: "USER",
        },
      });
      category = await prisma.category.create({ data: { name: `Integration ${suffix}` } });
      course = await prisma.course.create({
        data: {
          title: courseTitle,
          description: "Integration test course",
          price: 50,
          isPublished: true,
          categoryId: category.id,
          trainerId: trainer.id,
        },
      });
      lesson = await prisma.lesson.create({
        data: {
          courseId: course.id,
          title: "Protected lesson",
          position: 1,
          contentUrl: "https://res.cloudinary.com/test/video/upload/lesson.mp4",
          isPublished: true,
        },
      });
      platformAccount = await prisma.platformPaymentAccount.create({
        data: {
          method: "BANK_TRANSFER",
          label: `Platform bank ${suffix}`,
          value: `TEST-${suffix}`,
          isActive: true,
        },
      });
      originalSettings = await prisma.platformSettings.findUnique({ where: { id: "global" } });
      originalSettingsCaptured = true;
      await prisma.platformSettings.upsert({
        where: { id: "global" },
        create: { id: "global", commissionPercent: 15 },
        update: { commissionPercent: 15 },
      });
      trainerPayoutAccount = await prisma.trainerPaymentAccount.create({
        data: {
          trainerId: trainer.id,
          method: "BANK_TRANSFER",
          label: `Trainer payout ${suffix}`,
          value: `TRAINER-${suffix}`,
        },
      });
      if (!trainer || !admin || !user || !secondUser || !category || !course || !lesson || !platformAccount || !trainerPayoutAccount) {
        throw new Error("Integration test fixture setup did not complete");
      }

      const server = app.getHttpServer();
      const userAgent = request.agent(server);
      const secondUserAgent = request.agent(server);
      const adminAgent = request.agent(server);
      const trainerAgent = request.agent(server);

      const userLogin = await userAgent.post("/api/auth/login").send({ email: userEmail, password });
      assert.equal(userLogin.status, 200);

      const secondUserLogin = await secondUserAgent.post("/api/auth/login").send({ email: secondUserEmail, password });
      assert.equal(secondUserLogin.status, 200);

      const adminLogin = await adminAgent.post("/api/auth/login").send({ email: adminEmail, password });
      assert.equal(adminLogin.status, 200);

      const trainerLogin = await trainerAgent.post("/api/auth/login").send({ email: trainerEmail, password });
      assert.equal(trainerLogin.status, 200);

      const readiness = await request(server).get("/ready");
      assert.equal(readiness.status, 200);

      const enrollmentResponse = await userAgent.post("/api/enrollments").send({ courseId: course.id });
      assert.equal(enrollmentResponse.status, 201);
      const enrollmentId = enrollmentResponse.body.enrollment.id as string;
      const duplicateEnrollmentResponse = await userAgent.post("/api/enrollments").send({ courseId: course.id });
      assert.equal(duplicateEnrollmentResponse.status, 409);

      const lockedLessons = await userAgent.get(`/api/progress/lessons/course/${course.id}`);
      assert.equal(lockedLessons.status, 403);

      const firstProofToken = createPaymentProofToken(
        user.id,
        "https://res.cloudinary.com/test/image/upload/first-proof.jpg",
        fingerprintPaymentProof(Buffer.from("synthetic integration receipt one")),
      );
      const paymentResponse = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-${suffix}`,
        proofToken: firstProofToken,
      });
      assert.equal(paymentResponse.status, 201);
      assert.equal(paymentResponse.body.payment.platformAmount, "7.5");
      assert.equal(paymentResponse.body.payment.trainerNetAmount, "42.5");
      const rejectedPaymentId = paymentResponse.body.payment.id as string;

      const otherStudentPayment = await secondUserAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-OTHER-${suffix}`,
        proofToken: createPaymentProofToken(
          secondUser.id,
          "https://res.cloudinary.com/test/image/upload/other-proof.jpg",
          fingerprintPaymentProof(Buffer.from("other student's receipt")),
        ),
      });
      assert.equal(otherStudentPayment.status, 404);

      const adminPayments = await adminAgent.get("/api/payments");
      assert.equal(adminPayments.status, 200);
      const rejectedPayment = adminPayments.body.payments.find((item: { id: string }) => item.id === rejectedPaymentId);
      assert.ok(rejectedPayment);

      const rejectedReview = await adminAgent.patch(`/api/payments/${rejectedPaymentId}/review`).send({
        status: "REJECTED",
        rejectionReason: "Receipt could not be verified",
      });
      assert.equal(rejectedReview.status, 200);
      assert.equal(rejectedReview.body.payment.status, "REJECTED");

      const enrollmentAfterRejection = await prisma.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
      assert.equal(enrollmentAfterRejection.status, "PENDING_PAYMENT");
      const preservedRejectedPayment = await prisma.payment.findUniqueOrThrow({ where: { id: rejectedPaymentId } });
      assert.equal(preservedRejectedPayment.status, "REJECTED");

      const reusedRejectedProof = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-REUSED-PROOF-${suffix}`,
        proofToken: firstProofToken,
      });
      assert.equal(reusedRejectedProof.status, 409);
      assert.equal(reusedRejectedProof.body.message, "This payment proof has already been used");

      const retryProofToken = createPaymentProofToken(
        user.id,
        "https://res.cloudinary.com/test/image/upload/retry-proof.jpg",
        fingerprintPaymentProof(Buffer.from("synthetic integration receipt two")),
      );
      const reusedTransactionReference = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-${suffix}`,
        proofToken: retryProofToken,
      });
      assert.equal(reusedTransactionReference.status, 409);
      assert.equal(reusedTransactionReference.body.message, "This transaction reference was already used");

      const retryResponse = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-RETRY-${suffix}`,
        proofToken: retryProofToken,
      });
      assert.equal(retryResponse.status, 201);
      const retryPaymentId = retryResponse.body.payment.id as string;
      assert.notEqual(retryPaymentId, rejectedPaymentId);
      assert.equal(retryResponse.body.payment.enrollmentId, enrollmentId);

      const pendingDuplicate = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-PENDING-DUPLICATE-${suffix}`,
        proofToken: createPaymentProofToken(
          user.id,
          "https://res.cloudinary.com/test/image/upload/third-proof.jpg",
          fingerprintPaymentProof(Buffer.from("synthetic integration receipt three")),
        ),
      });
      assert.equal(pendingDuplicate.status, 409);
      assert.equal(pendingDuplicate.body.message, "This enrollment already has a pending payment");

      const enrollmentAfterRetry = await prisma.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
      assert.equal(enrollmentAfterRetry.status, "PENDING_PAYMENT");
      const preservedPaymentHistory = await prisma.payment.findMany({
        where: { enrollmentId },
        orderBy: { createdAt: "asc" },
      });
      assert.deepEqual(preservedPaymentHistory.map((item) => item.id), [rejectedPaymentId, retryPaymentId]);
      assert.deepEqual(preservedPaymentHistory.map((item) => item.status), ["REJECTED", "PENDING"]);

      const reviewResponse = await adminAgent.patch(`/api/payments/${retryPaymentId}/review`).send({ status: "VERIFIED" });
      assert.equal(reviewResponse.status, 200);
      assert.equal(reviewResponse.body.payment.status, "VERIFIED");
      const verifiedPayment = await prisma.payment.findUniqueOrThrow({ where: { id: retryPaymentId } });
      assert.equal(verifiedPayment.status, "VERIFIED");

      const enrollmentsAfterReview = await userAgent.get("/api/enrollments");
      assert.equal(enrollmentsAfterReview.status, 200);
      assert.equal(enrollmentsAfterReview.body.enrollments[0].status, "ACTIVE");

      const unlockedLessons = await userAgent.get(`/api/progress/lessons/course/${course.id}`);
      assert.equal(unlockedLessons.status, 200);
      assert.equal(unlockedLessons.body.lessons[0].id, lesson.id);
      assert.equal(unlockedLessons.body.lessons[0].contentUrl, lesson.contentUrl);

      const firstPayoutResponse = await adminAgent.post("/api/payments/trainer/payouts").send({
        trainerId: trainer.id,
        payoutAccountId: trainerPayoutAccount.id,
        amount: 10,
        transferReference: `PAY-${suffix}-DISPUTE`,
      });
      assert.equal(firstPayoutResponse.status, 201);
      const firstPayoutId = firstPayoutResponse.body.payout.id as string;
      assert.equal(firstPayoutResponse.body.payout.status, "AWAITING_CONFIRMATION");

      const payoutNotifications = await trainerAgent.get("/api/notifications");
      assert.equal(payoutNotifications.status, 200);
      assert.ok(payoutNotifications.body.notifications.some((notification: { type: string }) => notification.type === "TRAINER_PAYOUT_SENT"));

      const userCannotConfirm = await userAgent.patch(`/api/payments/trainer/payouts/${firstPayoutId}/confirm`).send({ confirmed: true });
      assert.equal(userCannotConfirm.status, 403);

      const disputeResponse = await trainerAgent.patch(`/api/payments/trainer/payouts/${firstPayoutId}/dispute`).send({
        disputeNote: "I checked my bank statement and this transfer has not arrived.",
      });
      assert.equal(disputeResponse.status, 200);
      assert.equal(disputeResponse.body.payout.status, "DISPUTED");

      const trainerCannotResolve = await trainerAgent.patch(`/api/payments/trainer/payouts/${firstPayoutId}/resolve`).send({
        resolution: "CANCELLED",
        resolutionNote: "Trainer must not resolve their own dispute.",
      });
      assert.equal(trainerCannotResolve.status, 403);

      const resolutionResponse = await adminAgent.patch(`/api/payments/trainer/payouts/${firstPayoutId}/resolve`).send({
        resolution: "CANCELLED",
        resolutionNote: "Transfer was returned by the bank; balance released for a new payout.",
      });
      assert.equal(resolutionResponse.status, 200);
      assert.equal(resolutionResponse.body.payout.status, "CANCELLED");

      const secondPayoutResponse = await adminAgent.post("/api/payments/trainer/payouts").send({
        trainerId: trainer.id,
        payoutAccountId: trainerPayoutAccount.id,
        amount: 5,
        transferReference: `PAY-${suffix}-CONFIRM`,
      });
      assert.equal(secondPayoutResponse.status, 201);
      const secondPayoutId = secondPayoutResponse.body.payout.id as string;

      const confirmResponse = await trainerAgent.patch(`/api/payments/trainer/payouts/${secondPayoutId}/confirm`).send({
        confirmed: true,
        confirmationNote: "Received in full.",
      });
      assert.equal(confirmResponse.status, 200);
      assert.equal(confirmResponse.body.payout.status, "CONFIRMED");

      const balanceResponse = await trainerAgent.get("/api/payments/trainer/balance");
      assert.equal(balanceResponse.status, 200);
      assert.equal(balanceResponse.body.availableBalance, 37.5);

      const refundResponse = await adminAgent.post(`/api/payments/${retryPaymentId}/refund`).send({
        refundReference: `REFUND-${suffix}`,
        reason: "Student requested cancellation within the approved refund period.",
        refundSent: true,
      });
      assert.equal(refundResponse.status, 200);
      assert.equal(refundResponse.body.payment.status, "REFUNDED");
      assert.equal(refundResponse.body.refund.amount, "50");

      const studentCannotRefund = await userAgent.post(`/api/payments/${retryPaymentId}/refund`).send({
        refundReference: `REFUND-USER-${suffix}`,
        reason: "Student cannot process a refund directly.",
        refundSent: true,
      });
      assert.equal(studentCannotRefund.status, 403);

      const duplicateRefund = await adminAgent.post(`/api/payments/${retryPaymentId}/refund`).send({
        refundReference: `REFUND-DUPLICATE-${suffix}`,
        reason: "This payment has already been fully refunded.",
        refundSent: true,
      });
      assert.equal(duplicateRefund.status, 409);

      const enrollmentAfterRefund = await userAgent.get(`/api/enrollments/${enrollmentId}`);
      assert.equal(enrollmentAfterRefund.status, 200);
      assert.equal(enrollmentAfterRefund.body.enrollment.status, "CANCELLED");

      const balanceAfterRefund = await trainerAgent.get("/api/payments/trainer/balance");
      assert.equal(balanceAfterRefund.body.availableBalance, -5);

      const reenrollmentResponse = await userAgent.post("/api/enrollments").send({ courseId: course.id });
      assert.equal(reenrollmentResponse.status, 201);
      assert.equal(reenrollmentResponse.body.enrollment.id, enrollmentId);
      assert.equal(reenrollmentResponse.body.enrollment.status, "PENDING_PAYMENT");
    } finally {
      try {
        if (trainer) await prisma.trainerPayout.deleteMany({ where: { trainerId: trainer.id } });
        if (course) {
          await prisma.paymentRefund.deleteMany({ where: { payment: { enrollment: { courseId: course.id } } } });
          const enrollmentIds = (await prisma.enrollment.findMany({
            where: { courseId: course.id },
            select: { id: true },
          })).map((item) => item.id);
          if (enrollmentIds.length > 0) {
            await prisma.payment.deleteMany({ where: { enrollmentId: { in: enrollmentIds } } });
          }
          await prisma.enrollment.deleteMany({ where: { courseId: course.id } });
        }
        if (lesson) await prisma.lessonProgress.deleteMany({ where: { lessonId: lesson.id } });
        if (trainerPayoutAccount) await prisma.trainerPaymentAccount.deleteMany({ where: { id: trainerPayoutAccount.id } });
        if (platformAccount) await prisma.platformPaymentAccount.delete({ where: { id: platformAccount.id } });
        if (lesson) await prisma.lesson.delete({ where: { id: lesson.id } });
        if (course) await prisma.course.delete({ where: { id: course.id } });
        if (category) await prisma.category.delete({ where: { id: category.id } });
        const userIds = [trainer?.id, admin?.id, user?.id, secondUser?.id].filter((id): id is string => id !== undefined);
        if (userIds.length > 0) {
          await prisma.user.deleteMany({ where: { id: { in: userIds } } });
        }
      } finally {
        if (originalSettingsCaptured) {
          if (originalSettings) {
            await prisma.platformSettings.update({
              where: { id: "global" },
              data: { commissionPercent: originalSettings.commissionPercent },
            });
          } else {
            await prisma.platformSettings.deleteMany({ where: { id: "global" } });
          }
        }
      }
    }
});
