import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import request from "supertest";

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });
process.env.NODE_ENV = "test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  test("enrollment and payment integration flow requires TEST_DATABASE_URL", { skip: "Set TEST_DATABASE_URL to a separate test database" }, () => {});
} else {
  if (process.env.DATABASE_URL && testDatabaseUrl === process.env.DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL to protect the development database");
  }

  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.DIRECT_URL = process.env.TEST_DIRECT_URL ?? testDatabaseUrl;
  delete process.env.RESEND_API_KEY;

  const { createNestApplication } = await import("../src/nest/app.factory.js");
  const app = await createNestApplication();
  const { prisma } = await import("../src/infrastructure/prisma/prisma.client.js");
  const { hashPassword } = await import("../src/modules/auth/password.js");
  const { createPaymentProofToken } = await import("../src/modules/payments/payment-proof.js");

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
    const trainerEmail = `integration-trainer-${suffix}@example.com`;
    const adminEmail = `integration-admin-${suffix}@example.com`;
    const password = "IntegrationPass123!";
    const courseTitle = `Integration course ${suffix}`;

    const [trainer, admin, user] = await Promise.all([
      prisma.user.create({
        data: {
          name: "Integration Trainer",
          email: trainerEmail,
          passwordHash: await hashPassword(password),
          role: "TRAINER",
        },
      }),
      prisma.user.create({
        data: {
          name: "Integration Admin",
          email: adminEmail,
          passwordHash: await hashPassword(password),
          role: "ADMIN",
        },
      }),
      prisma.user.create({
        data: {
          name: "Integration User",
          email: userEmail,
          passwordHash: await hashPassword(password),
          role: "USER",
        },
      }),
    ]);
    const category = await prisma.category.create({ data: { name: `Integration ${suffix}` } });
    const course = await prisma.course.create({
      data: {
        title: courseTitle,
        description: "Integration test course",
        price: 50,
        isPublished: true,
        categoryId: category.id,
        trainerId: trainer.id,
      },
    });
    const lesson = await prisma.lesson.create({
      data: {
        courseId: course.id,
        title: "Protected lesson",
        position: 1,
        contentUrl: "https://res.cloudinary.com/test/video/upload/lesson.mp4",
        isPublished: true,
      },
    });
    const platformAccount = await prisma.platformPaymentAccount.create({
      data: {
        method: "BANK_TRANSFER",
        label: `Platform bank ${suffix}`,
        value: `TEST-${suffix}`,
        isActive: true,
      },
    });
    const originalSettings = await prisma.platformSettings.findUnique({ where: { id: "global" } });
    await prisma.platformSettings.upsert({
      where: { id: "global" },
      create: { id: "global", commissionPercent: 15 },
      update: { commissionPercent: 15 },
    });
    const trainerPayoutAccount = await prisma.trainerPaymentAccount.create({
      data: {
        trainerId: trainer.id,
        method: "BANK_TRANSFER",
        label: `Trainer payout ${suffix}`,
        value: `TRAINER-${suffix}`,
      },
    });

    try {
      const server = app.getHttpServer();
      const userAgent = request.agent(server);
      const adminAgent = request.agent(server);
      const trainerAgent = request.agent(server);

      const userLogin = await userAgent.post("/api/auth/login").send({ email: userEmail, password });
      assert.equal(userLogin.status, 200);

      const adminLogin = await adminAgent.post("/api/auth/login").send({ email: adminEmail, password });
      assert.equal(adminLogin.status, 200);

      const trainerLogin = await trainerAgent.post("/api/auth/login").send({ email: trainerEmail, password });
      assert.equal(trainerLogin.status, 200);

      const readiness = await request(server).get("/ready");
      assert.equal(readiness.status, 200);

      const enrollmentResponse = await userAgent.post("/api/enrollments").send({ courseId: course.id });
      assert.equal(enrollmentResponse.status, 201);
      const enrollmentId = enrollmentResponse.body.enrollment.id as string;

      const lockedLessons = await userAgent.get(`/api/progress/lessons/course/${course.id}`);
      assert.equal(lockedLessons.status, 403);

      const paymentResponse = await userAgent.post("/api/payments").send({
        enrollmentId,
        platformPaymentAccountId: platformAccount.id,
        method: "BANK_TRANSFER",
        transactionRef: `TX-${suffix}`,
        proofToken: createPaymentProofToken(
          user.id,
          "https://res.cloudinary.com/test/image/upload/proof.jpg",
        ),
      });
      assert.equal(paymentResponse.status, 201);
      assert.equal(paymentResponse.body.payment.platformAmount, "7.5");
      assert.equal(paymentResponse.body.payment.trainerNetAmount, "42.5");

      const adminPayments = await adminAgent.get("/api/payments");
      assert.equal(adminPayments.status, 200);
      const payment = adminPayments.body.payments.find((item: { enrollmentId: string }) => item.enrollmentId === enrollmentId);
      assert.ok(payment);

      const reviewResponse = await adminAgent.patch(`/api/payments/${payment.id}/review`).send({ status: "VERIFIED" });
      assert.equal(reviewResponse.status, 200);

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

      const refundResponse = await adminAgent.post(`/api/payments/${payment.id}/refund`).send({
        refundReference: `REFUND-${suffix}`,
        reason: "Student requested cancellation within the approved refund period.",
        refundSent: true,
      });
      assert.equal(refundResponse.status, 200);
      assert.equal(refundResponse.body.payment.status, "REFUNDED");
      assert.equal(refundResponse.body.refund.amount, "50");

      const studentCannotRefund = await userAgent.post(`/api/payments/${payment.id}/refund`).send({
        refundReference: `REFUND-USER-${suffix}`,
        reason: "Student cannot process a refund directly.",
        refundSent: true,
      });
      assert.equal(studentCannotRefund.status, 403);

      const duplicateRefund = await adminAgent.post(`/api/payments/${payment.id}/refund`).send({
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
      await prisma.trainerPayout.deleteMany({ where: { trainerId: trainer.id } });
      await prisma.paymentRefund.deleteMany({ where: { payment: { enrollment: { courseId: course.id } } } });
      await prisma.payment.deleteMany({ where: { enrollmentId: { in: (await prisma.enrollment.findMany({ where: { courseId: course.id }, select: { id: true } })).map((item) => item.id) } } });
      await prisma.lessonProgress.deleteMany({ where: { lessonId: lesson.id } });
      await prisma.enrollment.deleteMany({ where: { courseId: course.id } });
      await prisma.trainerPaymentAccount.deleteMany({ where: { id: trainerPayoutAccount.id } });
      await prisma.platformPaymentAccount.delete({ where: { id: platformAccount.id } });
      await prisma.lesson.delete({ where: { id: lesson.id } });
      await prisma.course.delete({ where: { id: course.id } });
      await prisma.category.delete({ where: { id: category.id } });
      await prisma.user.deleteMany({ where: { id: { in: [trainer.id, admin.id, user.id] } } });
      if (originalSettings) {
        await prisma.platformSettings.update({ where: { id: "global" }, data: { commissionPercent: originalSettings.commissionPercent } });
      } else {
        await prisma.platformSettings.deleteMany({ where: { id: "global" } });
      }
    }
  });

}
