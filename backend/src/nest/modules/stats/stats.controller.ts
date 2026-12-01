import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service.js";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";

@Controller("api/stats")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class StatsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  async getStats() {
    const [learners, courses, trainers, reviewedPayments] = await Promise.all([
      this.prisma.user.count({ where: { role: UserRole.USER, isActive: true } }),
      this.prisma.course.count({ where: { isPublished: true } }),
      this.prisma.user.count({ where: { role: UserRole.TRAINER, isActive: true } }),
      this.prisma.payment.findMany({
        where: { reviewedAt: { not: null } },
        select: { createdAt: true, reviewedAt: true },
      }),
    ]);

    const approvalHours = reviewedPayments.length
      ? reviewedPayments.reduce((total, payment) => (
        total + ((payment.reviewedAt!.getTime() - payment.createdAt.getTime()) / 3_600_000)
      ), 0) / reviewedPayments.length
      : null;

    return {
      learners,
      courses,
      trainers,
      approvalHours: approvalHours === null ? null : Math.max(0, Math.round(approvalHours)),
    };
  }
}
