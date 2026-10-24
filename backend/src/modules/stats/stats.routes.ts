import { Router } from "express";
import { prisma } from "../../lib/prisma.js";

export const statsRouter = Router();

statsRouter.get("/", async (_request, response) => {
  const [learners, courses, trainers, reviewedPayments] = await Promise.all([
    prisma.user.count({ where: { role: "USER", isActive: true } }),
    prisma.course.count({ where: { isPublished: true } }),
    prisma.user.count({ where: { role: "TRAINER", isActive: true } }),
    prisma.payment.findMany({
      where: { reviewedAt: { not: null } },
      select: { createdAt: true, reviewedAt: true },
    }),
  ]);

  const approvalHours = reviewedPayments.length
    ? reviewedPayments.reduce((total, payment) => {
        return total + ((payment.reviewedAt!.getTime() - payment.createdAt.getTime()) / 3_600_000);
      }, 0) / reviewedPayments.length
    : null;

  response.json({
    learners,
    courses,
    trainers,
    approvalHours: approvalHours === null ? null : Math.max(0, Math.round(approvalHours)),
  });
});