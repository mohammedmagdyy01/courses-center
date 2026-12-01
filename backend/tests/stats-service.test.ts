import assert from "node:assert/strict";
import { UserRole, type PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { StatsService } from "../src/modules/stats/stats.service.js";

function createStatsService(reviewedPayments: Array<{ createdAt: Date; reviewedAt: Date | null }>) {
  const prisma = {
    user: {
      count: async ({ where }: { where: { role: UserRole } }) => (
        where.role === UserRole.USER ? 3 : 2
      ),
    },
    course: { count: async () => 4 },
    payment: { findMany: async () => reviewedPayments },
  } as unknown as PrismaClient;

  return new StatsService(prisma);
}

test("StatsService returns counts and rounded average payment review time", async () => {
  const service = createStatsService([
    { createdAt: new Date(0), reviewedAt: new Date(3_600_000) },
    { createdAt: new Date(0), reviewedAt: new Date(7_200_000) },
  ]);

  assert.deepEqual(await service.getStats(), {
    learners: 3,
    courses: 4,
    trainers: 2,
    approvalHours: 2,
  });
});

test("StatsService reports null when no reviewed payments exist", async () => {
  const service = createStatsService([]);

  assert.deepEqual(await service.getStats(), {
    learners: 3,
    courses: 4,
    trainers: 2,
    approvalHours: null,
  });
});
