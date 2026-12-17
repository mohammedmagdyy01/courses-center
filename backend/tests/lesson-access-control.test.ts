import assert from "node:assert/strict";
import { EnrollmentStatus, Prisma, UserRole } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { test } from "node:test";
import { EnrollmentsRepository } from "../src/modules/enrollments/enrollments.repository.js";
import { EnrollmentsService } from "../src/modules/enrollments/enrollments.service.js";
import { ProgressRepository } from "../src/modules/progress/progress.repository.js";
import { ProgressService } from "../src/modules/progress/progress.service.js";
import { AppError } from "../src/utils/app-error.js";

const trainerA = { sub: "trainer-a", role: UserRole.TRAINER };
const admin = { sub: "admin-1", role: UserRole.ADMIN };
const student = { sub: "student-1", role: UserRole.USER };

function lesson(id: string, trainerId: string, isPublished: boolean) {
  return {
    id,
    title: id,
    position: id === "published-lesson" ? 1 : 2,
    isPublished,
    contentUrl: `stored-${id}`,
    videoPublicId: `video-${id}`,
    course: { id: "course-1", title: "Course", trainerId },
  };
}

function createProgressHarness(options: {
  courseTrainerId?: string;
  hasActiveEnrollment?: boolean;
  lessonEnrollment?: { id: string; courseId: string } | null;
  lessons?: ReturnType<typeof lesson>[];
  userProgress?: Array<Record<string, unknown>>;
} = {}) {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const signedVideoIds: string[] = [];
  const notifications: unknown[] = [];
  const repository = {
    findCourse: async (...args: unknown[]) => {
      calls.push({ method: "findCourse", args });
      return { id: "course-1", trainerId: options.courseTrainerId ?? "trainer-b" };
    },
    findActiveEnrollmentForCourse: async (...args: unknown[]) => {
      calls.push({ method: "findActiveEnrollmentForCourse", args });
      return options.hasActiveEnrollment ? { id: "enrollment-1" } : null;
    },
    findLessons: async (...args: unknown[]) => {
      calls.push({ method: "findLessons", args });
      const lessons = options.lessons ?? [
        lesson("published-lesson", options.courseTrainerId ?? "trainer-b", true),
        lesson("draft-lesson", options.courseTrainerId ?? "trainer-b", false),
      ];
      return args[1] ? lessons.filter((item) => item.isPublished) : lessons;
    },
    findEnrollmentForLesson: async (...args: unknown[]) => {
      calls.push({ method: "findEnrollmentForLesson", args });
      return options.lessonEnrollment === undefined
        ? { id: "enrollment-1", courseId: "course-1" }
        : options.lessonEnrollment;
    },
    setProgress: async (...args: unknown[]) => {
      calls.push({ method: "setProgress", args });
      return { progress: { completedAt: new Date(0) }, lessonCount: 2, completedCount: 1, wasAlreadyCompleted: false };
    },
    findUserProgress: async (...args: unknown[]) => {
      calls.push({ method: "findUserProgress", args });
      return options.userProgress ?? [];
    },
  };
  const videoStorage = {
    getSignedUrl: (videoId: string) => {
      signedVideoIds.push(videoId);
      return `signed-${videoId}`;
    },
  };

  return {
    service: new ProgressService(
      repository as unknown as ProgressRepository,
      { create: async (notification: unknown) => { notifications.push(notification); } } as never,
      videoStorage as never,
    ),
    calls,
    signedVideoIds,
    notifications,
  };
}

test("Trainer cannot list another Trainer's lessons or trigger video signing", async () => {
  const harness = createProgressHarness({ courseTrainerId: "trainer-b" });

  await assert.rejects(
    () => harness.service.listLessons("course-1", trainerA),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );

  assert.deepEqual(harness.calls.map(({ method }) => method), ["findCourse"]);
  assert.deepEqual(harness.signedVideoIds, []);
});

test("Trainer can list published and unpublished lessons in their own course", async () => {
  const harness = createProgressHarness({ courseTrainerId: trainerA.sub });

  const response = await harness.service.listLessons("course-1", trainerA);

  assert.deepEqual(response.map(({ id }) => id), ["published-lesson", "draft-lesson"]);
  assert.equal((harness.calls.find(({ method }) => method === "findLessons")?.args[1]), false);
  assert.deepEqual(harness.signedVideoIds, ["video-published-lesson", "video-draft-lesson"]);
});

test("Admin can list published and unpublished lessons for any course", async () => {
  const harness = createProgressHarness({ courseTrainerId: "trainer-b" });

  const response = await harness.service.listLessons("course-1", admin);

  assert.deepEqual(response.map(({ id }) => id), ["published-lesson", "draft-lesson"]);
  assert.deepEqual(harness.signedVideoIds, ["video-published-lesson", "video-draft-lesson"]);
});

test("Student without ACTIVE or COMPLETED enrollment is rejected before lesson reads or signing", async () => {
  const harness = createProgressHarness({ hasActiveEnrollment: false });

  await assert.rejects(
    () => harness.service.listLessons("course-1", student),
    (error: unknown) => error instanceof AppError && error.statusCode === 403,
  );

  assert.deepEqual(harness.calls.map(({ method }) => method), ["findCourse", "findActiveEnrollmentForCourse"]);
  assert.deepEqual(harness.signedVideoIds, []);
});

test("Student lesson listing requests published lessons only after enrollment authorization", async () => {
  const harness = createProgressHarness({ hasActiveEnrollment: true });

  const response = await harness.service.listLessons("course-1", student);

  assert.deepEqual(response.map(({ id }) => id), ["published-lesson"]);
  assert.deepEqual(harness.calls.find(({ method }) => method === "findLessons")?.args, ["course-1", true]);
  assert.deepEqual(harness.signedVideoIds, ["video-published-lesson"]);
});

test("Student cannot create or update progress for an unpublished lesson", async () => {
  const harness = createProgressHarness({ lessonEnrollment: null });

  await assert.rejects(
    () => harness.service.updateLessonProgress("draft-lesson", student, { completed: true }),
    (error: unknown) => error instanceof AppError && error.statusCode === 403,
  );

  assert.deepEqual(harness.calls.map(({ method }) => method), ["findEnrollmentForLesson"]);
  assert.deepEqual(harness.signedVideoIds, []);
});

test("published lesson progress continues through the existing update path", async () => {
  const harness = createProgressHarness();

  const result = await harness.service.updateLessonProgress("published-lesson", student, { completed: true });

  assert.equal(result.progressPercentage, 50);
  assert.deepEqual(harness.calls.map(({ method }) => method), ["findEnrollmentForLesson", "setProgress"]);
});

test("GET progress/me excludes unpublished lessons and never signs their videos", async () => {
  const published = lesson("published-lesson", "trainer-a", true);
  const draft = lesson("draft-lesson", "trainer-a", false);
  const harness = createProgressHarness({
    userProgress: [{
      id: "enrollment-1",
      status: EnrollmentStatus.ACTIVE,
      course: { id: "course-1", title: "Course", lessons: [published, draft] },
      progress: [
        { id: "progress-published", lesson: published },
        { id: "progress-draft", lesson: draft },
      ],
    }],
  });

  const [result] = await harness.service.listMyProgress(student) as Array<{
    course: { lessons: Array<{ id: string }> };
    progress: Array<{ lesson: { id: string } }>;
  }>;

  assert.deepEqual(result.course.lessons.map(({ id }) => id), ["published-lesson"]);
  assert.deepEqual(result.progress.map(({ lesson: item }) => item.id), ["published-lesson"]);
  assert.deepEqual(harness.signedVideoIds, ["video-published-lesson", "video-published-lesson"]);
  assert.equal("videoPublicId" in result.course.lessons[0], false);
  assert.equal("videoPublicId" in result.progress[0].lesson, false);
  assert.equal(JSON.stringify(result).includes("draft-lesson"), false);
  assert.equal(JSON.stringify(result).includes("video-draft-lesson"), false);
});

test("GET progress/me hides URLs and public IDs for pending enrollments", async () => {
  const published = lesson("published-lesson", "trainer-a", true);
  const harness = createProgressHarness({
    userProgress: [{
      id: "enrollment-1",
      status: EnrollmentStatus.PENDING_PAYMENT,
      course: { id: "course-1", title: "Course", lessons: [published] },
      progress: [{ id: "progress-published", lesson: published }],
    }],
  });

  const [result] = await harness.service.listMyProgress(student) as Array<{
    course: { lessons: Array<{ contentUrl: string | null; videoPublicId?: string | null }> };
    progress: Array<{ lesson: { contentUrl: string | null; videoPublicId?: string | null } }>;
  }>;

  assert.equal(result.course.lessons[0].contentUrl, null);
  assert.equal(result.progress[0].lesson.contentUrl, null);
  assert.equal("videoPublicId" in result.course.lessons[0], false);
  assert.equal("videoPublicId" in result.progress[0].lesson, false);
  assert.deepEqual(harness.signedVideoIds, []);
});

function enrollment(status: EnrollmentStatus) {
  return {
    id: "enrollment-1",
    status,
    userId: student.sub,
    user: { name: "Student" },
    course: {
      id: "course-1",
      trainer: { id: "trainer-1" },
      lessons: [
        { id: "published-lesson", title: "Published", position: 1, contentUrl: "stale-video-url", videoPublicId: "video-published", isPublished: true },
        { id: "draft-lesson", title: "Draft", position: 2, contentUrl: "draft-url", videoPublicId: "video-draft", isPublished: false },
      ],
    },
  };
}

function createEnrollmentService(
  repositoryOverride: Record<string, unknown> = {},
  signedVideoIds: string[] = [],
) {
  const repository = {
    findMany: async () => [enrollment(EnrollmentStatus.PENDING_PAYMENT)],
    findById: async () => enrollment(EnrollmentStatus.PENDING_PAYMENT),
    ...repositoryOverride,
  };
  return new EnrollmentsService(
    repository as unknown as EnrollmentsRepository,
    { create: async () => undefined } as never,
    {
      getSignedUrl: (videoId: string) => {
        signedVideoIds.push(videoId);
        return `fresh-${videoId}`;
      },
    } as never,
  );
}

test("Pending USER enrollment responses include an empty lessons list without exposing lessons", async () => {
  const service = createEnrollmentService();

  const [listed] = await service.list(student) as Array<{ course: { lessons: Array<{ id: string }> } }>;
  const detailed = await service.getById("enrollment-1", student) as { course: { lessons: Array<{ id: string }> } };

  assert.deepEqual(listed.course.lessons, []);
  assert.deepEqual(detailed.course.lessons, []);
  assert.equal(JSON.stringify(listed).includes("draft-lesson"), false);
  assert.equal(JSON.stringify(detailed).includes("published-lesson"), false);
});

test("ACTIVE and COMPLETED USER enrollments include published lessons with fresh URLs but no public IDs", async () => {
  for (const status of [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]) {
    const signedVideoIds: string[] = [];
    const service = createEnrollmentService({
      findMany: async () => [enrollment(status)],
      findById: async () => enrollment(status),
    }, signedVideoIds);

    const [listed] = await service.list(student) as Array<{
      course: { lessons: Array<{ id: string; contentUrl: string | null; videoPublicId?: string }> };
    }>;
    const detailed = await service.getById("enrollment-1", student) as {
      course: { lessons: Array<{ id: string; contentUrl: string | null; videoPublicId?: string }> };
    };

    assert.deepEqual(listed.course.lessons.map(({ id }) => id), ["published-lesson"]);
    assert.deepEqual(detailed.course.lessons.map(({ id }) => id), ["published-lesson"]);
    assert.equal(listed.course.lessons[0].contentUrl, "fresh-video-published");
    assert.equal(detailed.course.lessons[0].contentUrl, "fresh-video-published");
    assert.equal("videoPublicId" in listed.course.lessons[0], false);
    assert.equal("videoPublicId" in detailed.course.lessons[0], false);
    assert.deepEqual(signedVideoIds, ["video-published", "video-published"]);
  }
});

test("Inactive Admin and Trainer enrollment responses retain lesson visibility with hidden URLs", async () => {
  for (const actor of [admin, trainerA]) {
    const service = createEnrollmentService();
    const [result] = await service.list(actor) as Array<{
      course: { lessons: Array<{ id: string; contentUrl: string | null; videoPublicId?: string }> };
    }>;

    assert.deepEqual(result.course.lessons, [
      { id: "published-lesson", title: "Published", position: 1, contentUrl: null },
    ]);
    assert.equal("videoPublicId" in result.course.lessons[0], false);
  }
});

test("Creating a pending enrollment does not expose lesson URLs or public IDs", async () => {
  const service = createEnrollmentService({
    findUserById: async () => ({ id: student.sub }),
    findPublishedCourseById: async () => ({ id: "course-1" }),
    findByUserAndCourse: async () => null,
    create: async () => enrollment(EnrollmentStatus.PENDING_PAYMENT),
  });

  const result = await service.create(student, { courseId: "course-1" }) as {
    course: { lessons: Array<{ contentUrl: string | null; videoPublicId?: string }> };
  };

  assert.deepEqual(result.course.lessons, []);
});

test("Progress repository scopes lesson enrollment to published lessons", async () => {
  let query: unknown;
  const database = {
    enrollment: {
      findFirst: async (args: unknown) => {
        query = args;
        return null;
      },
    },
  };
  const repository = new ProgressRepository(database as unknown as PrismaClient);

  await repository.findEnrollmentForLesson(student.sub, "draft-lesson");

  assert.deepEqual(query, {
    where: {
      userId: student.sub,
      status: { in: ["ACTIVE", "COMPLETED"] },
      course: { lessons: { some: { id: "draft-lesson", isPublished: true } } },
    },
    select: { id: true, courseId: true },
  });
});

test("COMPLETED enrollments remain eligible to access newly published course lessons", async () => {
  let query: unknown;
  const database = {
    enrollment: {
      findFirst: async (args: unknown) => {
        query = args;
        return { id: "enrollment-1" };
      },
    },
  };
  const repository = new ProgressRepository(database as unknown as PrismaClient);

  await repository.findActiveEnrollmentForCourse(student.sub, "course-1");

  assert.deepEqual(
    (query as { where: { status: unknown } }).where.status,
    { in: ["ACTIVE", "COMPLETED"] },
  );
});

test("Progress repository applies the requested published-only lesson filter", async () => {
  const queries: unknown[] = [];
  const database = {
    lesson: {
      findMany: async (args: unknown) => {
        queries.push(args);
        return [];
      },
    },
  };
  const repository = new ProgressRepository(database as unknown as PrismaClient);

  await repository.findLessons("course-1", true);
  await repository.findLessons("course-1", false);

  assert.deepEqual(
    queries.map((query) => (query as { where: unknown }).where),
    [
      { courseId: "course-1", isPublished: true },
      { courseId: "course-1" },
    ],
  );
});

test("Progress transaction rejects a lesson unpublished before the write and does not upsert", async () => {
  let lessonQuery: unknown;
  let upsertCalls = 0;
  const transaction = {
    lesson: {
      findFirst: async (args: unknown) => {
        lessonQuery = args;
        return null;
      },
    },
    lessonProgress: {
      upsert: async () => {
        upsertCalls += 1;
        return {};
      },
    },
  };
  const database = {
    $transaction: async (callback: (tx: typeof transaction) => Promise<unknown>) => callback(transaction),
  };
  const repository = new ProgressRepository(database as unknown as PrismaClient);

  await assert.rejects(
    () => repository.setProgress("enrollment-1", "draft-lesson", true),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );

  assert.deepEqual(lessonQuery, {
    where: { id: "draft-lesson", isPublished: true },
    select: { courseId: true, course: { select: { isFinished: true } } },
  });
  assert.equal(upsertCalls, 0);
});

test("Progress repository filters unpublished lessons from progress responses", async () => {
  let query: unknown;
  const database = {
    enrollment: {
      findMany: async (args: unknown) => {
        query = args;
        return [];
      },
    },
  };
  const repository = new ProgressRepository(database as unknown as PrismaClient);

  await repository.findUserProgress(student.sub);

  const include = (query as { include: { course: { select: { lessons: { where: unknown } } }; progress: { where: unknown } } }).include;
  assert.deepEqual(include.course.select.lessons.where, { isPublished: true });
  assert.deepEqual(include.progress.where, { lesson: { is: { isPublished: true } } });
});

test("Enrollment repository filters its included lessons to published content", async () => {
  const queries: unknown[] = [];
  const database = {
    enrollment: {
      findMany: async (args: unknown) => {
        queries.push(args);
        return [];
      },
      findUnique: async (args: unknown) => {
        queries.push(args);
        return null;
      },
    },
  };
  const repository = new EnrollmentsRepository(database as unknown as PrismaClient);

  await repository.findMany({ userId: student.sub });
  await repository.findById("enrollment-1");

  for (const query of queries) {
    const include = (query as {
      include: {
        course: { include: { lessons: { where: unknown; select: Record<string, boolean> } } };
        payments: { where: unknown; orderBy: unknown; take: number };
      };
    }).include;
    assert.deepEqual(include.course.include.lessons.where, { isPublished: true });
    assert.equal(include.course.include.lessons.select.videoPublicId, true);
    assert.deepEqual(include.payments.where, { status: { in: ["PENDING", "REJECTED"] } });
    assert.deepEqual(include.payments.orderBy, { createdAt: "desc" });
    assert.equal(include.payments.take, 1);
  }
});

test("Enrollment repository maps concurrent duplicate creates to the existing 409 response", async () => {
  const database = {
    enrollment: {
      create: async () => {
        throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "test",
          meta: { target: ["userId", "courseId"] },
        });
      },
    },
  };
  const repository = new EnrollmentsRepository(database as unknown as PrismaClient);

  await assert.rejects(
    () => repository.create(student.sub, "course-1"),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 409 &&
      error.message === "You are already enrolled in this course",
  );
});
