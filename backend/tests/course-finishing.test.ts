import assert from "node:assert/strict";
import { EnrollmentStatus, Prisma, UserRole } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { CoursesRepository } from "../src/modules/courses/courses.repository.js";
import { CoursesService } from "../src/modules/courses/courses.service.js";
import { ProgressRepository } from "../src/modules/progress/progress.repository.js";
import { ProgressService } from "../src/modules/progress/progress.service.js";
import { AppError } from "../src/utils/app-error.js";

const trainer = { sub: "trainer-1", role: UserRole.TRAINER };
const admin = { sub: "admin-1", role: UserRole.ADMIN };
const student = { sub: "student-1", role: UserRole.USER };

function createProgressRepositoryHarness(options: {
  isFinished: boolean;
  enrollmentStatus?: "ACTIVE" | "COMPLETED" | "CANCELLED";
  completedAt?: Date;
  lessonCount: number;
  completedCount: number;
}) {
  const calls: string[] = [];
  const isolationLevels: unknown[] = [];
  let enrollmentState: {
    courseId: string;
    userId: string;
    status: "ACTIVE" | "COMPLETED" | "CANCELLED";
    completedAt: Date | null;
  } = {
    courseId: "course-1",
    userId: student.sub,
    status: options.enrollmentStatus ?? "ACTIVE",
    completedAt: options.completedAt ?? null,
  };
  const notifications: unknown[] = [];
  const transaction = {
    lesson: {
      findFirst: async () => ({
        courseId: "course-1",
        course: { isFinished: options.isFinished },
      }),
      count: async () => options.lessonCount,
    },
    enrollment: {
      findUnique: async () => enrollmentState,
      updateMany: async ({ data }: { data: { status: "COMPLETED"; completedAt: Date } }) => {
        calls.push("enrollment.updateMany");
        enrollmentState = { ...enrollmentState, ...data };
        return { count: 1 };
      },
    },
    lessonProgress: {
      findUnique: async () => null,
      upsert: async () => ({ id: "progress-1", completedAt: new Date() }),
      count: async () => options.completedCount,
    },
    notification: {
      create: async (args: { data: unknown }) => {
        notifications.push(args.data);
        return args.data;
      },
    },
  };
  const database = {
    $transaction: async (
      callback: (tx: typeof transaction) => Promise<unknown>,
      options?: { isolationLevel?: unknown },
    ) => {
      isolationLevels.push(options?.isolationLevel);
      return callback(transaction);
    },
  };

  return {
    repository: new ProgressRepository(database as unknown as PrismaClient),
    calls,
    isolationLevels,
    getEnrollmentState: () => enrollmentState,
    notifications,
  };
}

test("100 percent progress in an unfinished course does not complete the enrollment", async () => {
  const harness = createProgressRepositoryHarness({
    isFinished: false,
    lessonCount: 2,
    completedCount: 2,
  });
  const repository = {
    findEnrollmentForLesson: async () => ({ id: "enrollment-1", courseId: "course-1" }),
    setProgress: (...args: Parameters<ProgressRepository["setProgress"]>) =>
      harness.repository.setProgress(...args),
  };
  const notifications: unknown[] = [];
  const service = new ProgressService(
    repository as unknown as ProgressRepository,
    { create: async (notification: unknown) => { notifications.push(notification); } } as never,
    { getSignedUrl: () => "" } as never,
  );

  const result = await service.updateLessonProgress("lesson-2", student, { completed: true });

  assert.equal(result.progressPercentage, 100);
  assert.equal(harness.calls.includes("enrollment.updateMany"), false);
  assert.deepEqual(harness.isolationLevels, [Prisma.TransactionIsolationLevel.Serializable]);
  assert.deepEqual(notifications, []);
});

test("progress completion notifies once when the finished course enrollment transitions", async () => {
  const harness = createProgressRepositoryHarness({
    isFinished: true,
    lessonCount: 2,
    completedCount: 2,
  });
  const repository = {
    findEnrollmentForLesson: async () => ({ id: "enrollment-1", courseId: "course-1" }),
    setProgress: (...args: Parameters<ProgressRepository["setProgress"]>) =>
      harness.repository.setProgress(...args),
  };
  const service = new ProgressService(
    repository as unknown as ProgressRepository,
    { create: async () => undefined } as never,
    { getSignedUrl: () => "" } as never,
  );

  await service.updateLessonProgress("lesson-2", student, { completed: true });
  await service.updateLessonProgress("lesson-2", student, { completed: true });

  assert.equal(harness.notifications.length, 1);
});

function createFinishRepositoryHarness(options: {
  isFinished?: boolean;
  publishedLessonIds?: string[];
  failNotification?: boolean;
  enrollments?: Array<{
    id: string;
    userId: string;
    status?: "ACTIVE" | "COMPLETED";
    completedAt?: Date | null;
    completedLessonIds: string[];
  }>;
} = {}) {
  const calls: string[] = [];
  const isolationLevels: unknown[] = [];
  let course = {
    id: "course-1",
    trainerId: trainer.sub,
    isPublished: true,
    isFinished: options.isFinished ?? false,
  };
  const transitionedEnrollmentIds: string[] = [];
  const enrollments: Array<{
    id: string;
    userId: string;
    status: "ACTIVE" | "COMPLETED";
    completedAt: Date | null;
    completedLessonIds: string[];
  }> = (options.enrollments ?? [
    { id: "eligible", userId: "student-eligible", completedLessonIds: ["lesson-1", "lesson-2"] },
    { id: "incomplete", userId: "student-incomplete", completedLessonIds: ["lesson-1"] },
  ]).map((enrollment) => ({
    ...enrollment,
    status: enrollment.status ?? "ACTIVE",
    completedAt: enrollment.completedAt ?? null,
  }));
  const notifications: Array<Record<string, unknown>> = [];
  let shouldFailNotification = options.failNotification ?? false;
  const transaction = {
    course: {
      findUnique: async () => ({ ...course, category: {}, trainer: {} }),
      update: async () => {
        calls.push("course.update");
        course = { ...course, isFinished: true };
        return { ...course, category: {}, trainer: {} };
      },
    },
    lesson: {
      findMany: async () => (options.publishedLessonIds ?? ["lesson-1", "lesson-2"]).map((id) => ({ id })),
    },
    enrollment: {
      findMany: async ({ where }: { where: { status: "ACTIVE" } }) => enrollments
        .filter((enrollment) => enrollment.status === where.status)
        .map((enrollment) => ({
          id: enrollment.id,
          userId: enrollment.userId,
          progress: enrollment.completedLessonIds.map((lessonId) => ({ lessonId })),
        })),
      updateMany: async ({ where, data }: {
        where: { id: string; status: "ACTIVE" };
        data: { status: "COMPLETED"; completedAt: Date };
      }) => {
        calls.push("enrollment.updateMany");
        transitionedEnrollmentIds.push(where.id);
        const enrollment = enrollments.find(({ id }) => id === where.id && where.status === "ACTIVE");
        if (!enrollment) return { count: 0 };
        enrollment.status = data.status;
        enrollment.completedAt = data.completedAt;
        return { count: 1 };
      },
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("notification.create");
        if (shouldFailNotification) {
          throw new Error("Synthetic notification persistence failure");
        }
        notifications.push(data);
        return data;
      },
    },
  };
  const database = {
    $transaction: async (
      callback: (tx: typeof transaction) => Promise<unknown>,
      options?: { isolationLevel?: unknown },
    ) => {
      isolationLevels.push(options?.isolationLevel);
      const previousCourse = { ...course };
      const previousEnrollments = enrollments.map((enrollment) => ({ ...enrollment }));
      const previousNotificationCount = notifications.length;
      try {
        return await callback(transaction);
      } catch (error) {
        course = previousCourse;
        enrollments.splice(0, enrollments.length, ...previousEnrollments);
        notifications.splice(previousNotificationCount);
        throw error;
      }
    },
  };

  return {
    repository: new CoursesRepository(database as unknown as PrismaClient),
    calls,
    isolationLevels,
    transitionedEnrollmentIds,
    enrollments,
    notifications,
    getCourse: () => course,
    setFailNotification: (fail: boolean) => { shouldFailNotification = fail; },
  };
}

test("finishing completes only active enrollments with all published lessons completed", async () => {
  const harness = createFinishRepositoryHarness();

  const result = await harness.repository.finishCourse("course-1", trainer.sub);

  assert.equal(result.isFinished, true);
  assert.deepEqual(harness.transitionedEnrollmentIds, ["eligible"]);
  assert.deepEqual(harness.notifications, [{
    userId: "student-eligible",
    type: "COURSE_COMPLETED",
    title: "Course completed",
    message: "You completed all lessons in this course.",
  }]);
  assert.deepEqual(harness.isolationLevels, [Prisma.TransactionIsolationLevel.Serializable]);
});

test("finishing an already finished course does not repeat enrollment transitions", async () => {
  const harness = createFinishRepositoryHarness({ isFinished: true });

  const result = await harness.repository.finishCourse("course-1", trainer.sub);
  await harness.repository.finishCourse("course-1", trainer.sub);

  assert.equal(result.isFinished, true);
  assert.deepEqual(harness.calls, []);
  assert.deepEqual(harness.notifications, []);
});

test("finishing leaves already completed enrollment dates unchanged", async () => {
  const completedAt = new Date("2025-01-01T00:00:00.000Z");
  const harness = createFinishRepositoryHarness({
    enrollments: [{
      id: "completed",
      userId: "student-completed",
      status: "COMPLETED",
      completedAt,
      completedLessonIds: ["lesson-1", "lesson-2"],
    }],
  });

  const result = await harness.repository.finishCourse("course-1", trainer.sub);

  assert.equal(result.isFinished, true);
  assert.deepEqual(harness.transitionedEnrollmentIds, []);
  assert.deepEqual(harness.notifications, []);
  assert.equal(harness.enrollments[0].status, "COMPLETED");
  assert.equal(harness.enrollments[0].completedAt, completedAt);
});

test("finishing a course with no published lessons completes no enrollments", async () => {
  const harness = createFinishRepositoryHarness({ publishedLessonIds: [] });

  const result = await harness.repository.finishCourse("course-1", trainer.sub);

  assert.equal(result.isFinished, true);
  assert.equal(harness.calls.includes("enrollment.updateMany"), false);
  assert.deepEqual(harness.notifications, []);
});

test("only the owning Trainer can finish a course", async () => {
  const finishCalls: unknown[][] = [];
  const repository = {
    findById: async () => ({
      id: "course-1",
      trainerId: "trainer-other",
      isPublished: true,
    }),
    finishCourse: async (...args: unknown[]) => {
      finishCalls.push(args);
      return { id: "course-1", isFinished: true };
    },
  };
  const service = new CoursesService(
    repository as unknown as CoursesRepository,
  );

  await assert.rejects(
    () => service.finish("course-1", trainer),
    (error: unknown) => error instanceof AppError && error.statusCode === 403,
  );
  assert.deepEqual(finishCalls, []);
});

test("Admin and students cannot finish a course through the service", async () => {
  const finishCalls: unknown[][] = [];
  const service = new CoursesService(
    {
      findById: async () => ({ id: "course-1", trainerId: trainer.sub }),
      finishCourse: async (...args: unknown[]) => {
        finishCalls.push(args);
        return { id: "course-1", isFinished: true };
      },
    } as unknown as CoursesRepository,
  );

  for (const actor of [admin, student]) {
    await assert.rejects(
      () => service.finish("course-1", actor),
      (error: unknown) => error instanceof AppError && error.statusCode === 403,
    );
  }
  assert.deepEqual(finishCalls, []);
});

test("finish notifications roll back with completion and are persisted once on retry", async () => {
  const harness = createFinishRepositoryHarness({ failNotification: true });

  await assert.rejects(
    () => harness.repository.finishCourse("course-1", trainer.sub),
    /Synthetic notification persistence failure/u,
  );
  assert.equal(harness.getCourse().isFinished, false);
  assert.equal(harness.enrollments[0].status, "ACTIVE");
  assert.deepEqual(harness.notifications, []);

  harness.setFailNotification(false);
  await harness.repository.finishCourse("course-1", trainer.sub);
  await harness.repository.finishCourse("course-1", trainer.sub);

  assert.equal(harness.getCourse().isFinished, true);
  assert.equal(harness.enrollments[0].status, "COMPLETED");
  assert.equal(harness.notifications.length, 1);
});

test("new lessons do not revoke a completed enrollment or replace its completion date", async () => {
  const originalCompletedAt = new Date("2025-01-01T00:00:00.000Z");
  const harness = createProgressRepositoryHarness({
    isFinished: true,
    enrollmentStatus: EnrollmentStatus.COMPLETED,
    completedAt: originalCompletedAt,
    lessonCount: 3,
    completedCount: 2,
  });

  const result = await harness.repository.setProgress("enrollment-1", "lesson-3", true);

  assert.equal(result.newlyCompleted, false);
  assert.equal(harness.calls.includes("enrollment.updateMany"), false);
  assert.equal(harness.getEnrollmentState().status, EnrollmentStatus.COMPLETED);
  assert.equal(harness.getEnrollmentState().completedAt, originalCompletedAt);
});
