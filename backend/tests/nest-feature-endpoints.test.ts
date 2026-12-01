import assert from "node:assert/strict";
import "reflect-metadata";
import { after, before, beforeEach, test } from "node:test";
import supertest from "supertest";
import { UserRole } from "@prisma/client";

const jwtSecret = "nest-feature-endpoints-test-secret-only";
const testUserId = "nest-feature-endpoints-user";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/nest_feature_routes";
process.env.JWT_SECRET = jwtSecret;
process.env.RESEND_API_KEY = "test-resend-key";
process.env.EMAIL_FROM = "feature-tests@example.test";
process.env.FRONTEND_URL = "http://localhost:3000";

const { Module } = await import("@nestjs/common");
const { APP_FILTER, NestFactory } = await import("@nestjs/core");
const { createAccessToken } = await import("../src/modules/auth/token.js");
const { UsersService } = await import("../src/modules/users/users.service.js");
const { CategoriesService } = await import("../src/modules/categories/categories.service.js");
const { CoursesService } = await import("../src/modules/courses/courses.service.js");
const { EnrollmentsService } = await import("../src/modules/enrollments/enrollments.service.js");
const { NotificationsService } = await import("../src/modules/notifications/notifications.service.js");
const { ProgressService } = await import("../src/modules/progress/progress.service.js");
const { TrainerApplicationsService } = await import("../src/modules/trainer-applications/trainer-applications.service.js");
const { AdminInvitationsService } = await import("../src/modules/admin-invitations/admin-invitations.service.js");
const { PaymentsService } = await import("../src/modules/payments/payments.service.js");
const { StatsService } = await import("../src/modules/stats/stats.service.js");
const { JwtAuthGuard } = await import("../src/nest/common/auth/jwt-auth.guard.js");
const { PasswordChangeGuard } = await import("../src/nest/common/auth/password-change.guard.js");
const { RolesGuard } = await import("../src/nest/common/auth/roles.guard.js");
const { HttpExceptionFilter } = await import("../src/nest/http-exception.filter.js");
const { PrismaService } = await import("../src/nest/prisma/prisma.service.js");
const { UsersController } = await import("../src/nest/modules/users/users.controller.js");
const { CategoriesController } = await import("../src/nest/modules/categories/categories.controller.js");
const { CoursesController } = await import("../src/nest/modules/courses/courses.controller.js");
const { EnrollmentsController } = await import("../src/nest/modules/enrollments/enrollments.controller.js");
const { NotificationsController } = await import("../src/nest/modules/notifications/notifications.controller.js");
const { ProgressController } = await import("../src/nest/modules/progress/progress.controller.js");
const { StatsController } = await import("../src/nest/modules/stats/stats.controller.js");
const { TrainerApplicationsController } = await import("../src/nest/modules/trainer-applications/trainer-applications.controller.js");
const { AdminInvitationsController } = await import("../src/nest/modules/admin-invitations/admin-invitations.controller.js");
const { PaymentsController } = await import("../src/nest/modules/payments/payments.controller.js");

let databaseRole = UserRole.ADMIN;
let serviceCalls: Record<string, unknown[][]> = {};

const publicUser = {
  id: testUserId,
  name: "Test User",
  email: "test@example.test",
  role: UserRole.ADMIN,
  isActive: true,
  emailVerified: true,
  mustChangePassword: false,
};

function createServiceMock(serviceName: string) {
  return new Proxy({}, {
    get: (_target, key: string | symbol) => {
      if (typeof key !== "string" || key === "then") return undefined;
      return async (...args: unknown[]) => {
        serviceCalls[`${serviceName}.${key}`] ??= [];
        serviceCalls[`${serviceName}.${key}`].push(args);

        switch (`${serviceName}.${key}`) {
        case "users.listUsers": return { users: [publicUser], total: 1 };
        case "users.getUserById": return publicUser;
        case "users.listTrainers": return [publicUser];
        case "users.createTrainer": return { ...publicUser, ...args[0], role: UserRole.TRAINER };
        case "users.updateUser":
        case "users.updateTrainer": return { ...publicUser, ...args[1] };
        case "categories.list": return [{ id: "category-1", name: "Category" }];
        case "categories.getById": return { id: args[0], name: "Category", _count: { courses: 0 } };
        case "categories.create": return { id: "category-1", name: (args[0] as { name: string }).name };
        case "categories.update": return { id: args[0], name: (args[1] as { name?: string }).name };
        case "courses.list": return { courses: [{ id: "course-1" }], total: 1 };
        case "courses.getById": return { id: args[0], isPublished: true };
        case "courses.create": return { id: "course-1", title: (args[1] as { title: string }).title };
        case "courses.update": return { id: args[0] };
        case "enrollments.list": return [{ id: "enrollment-1" }];
        case "enrollments.getById": return { id: args[0] };
        case "enrollments.create": return { id: "enrollment-1", courseId: (args[1] as { courseId: string }).courseId };
        case "enrollments.update": return { id: args[0], status: (args[2] as { status: string }).status };
        case "notifications.list": return [{ id: "notification-1" }];
        case "progress.listLessons": return [{ id: "lesson-1" }];
        case "progress.createLesson": return { id: "lesson-1" };
        case "progress.updateLesson": return { id: args[0] };
        case "progress.uploadLessonVideo": return { id: args[0], contentUrl: "https://example.test/video" };
        case "progress.listMyProgress": return [{ courseId: "course-1" }];
        case "progress.updateLessonProgress": return { progressPercentage: 50 };
        case "trainerApplications.getMine": return null;
        case "trainerApplications.submit": return { id: "application-1", status: "PENDING" };
        case "trainerApplications.list": return [{ id: "application-1" }];
        case "trainerApplications.review": return { id: args[0], status: (args[2] as { status: string }).status };
        case "adminInvitations.invite": return { email: (args[0] as { email: string }).email, delivery: "sent" };
        case "adminInvitations.accept": return publicUser;
        case "stats.getStats": return { learners: 1, courses: 1, trainers: 1, approvalHours: 1 };
        case "payments.list": return { payments: [{ id: "payment-1" }], total: 1 };
        case "payments.getPaymentMethods": return [];
        case "payments.listPlatformPaymentAccounts": return [];
        case "payments.getPlatformCommission": return { commissionPercent: 15 };
        case "payments.setPlatformCommission": return { commissionPercent: (args[0] as { commissionPercent: number }).commissionPercent };
        case "payments.getTrainerBalance": return { trainerId: args[0], availableBalance: 0 };
        case "payments.listTrainerPayouts": return [];
        case "payments.getTrainerAccountsForAdmin":
        case "payments.getTrainerAccounts": return [];
        case "payments.saveTrainerAccount": return { id: "trainer-account-1" };
        case "payments.uploadProof": return { proofId: "proof-1", proofUrl: "https://example.test/proof" };
        case "payments.getById": return { id: args[0] };
        case "payments.create": return { id: "payment-1" };
        case "payments.refundVerifiedPayment": return {
          refund: { id: "refund-1", amount: "100", refundReference: "REF-1" },
          payment: { id: "payment-1", status: "REFUNDED" },
        };
        case "payments.review": return { id: args[0], status: (args[2] as { status: string }).status };
          default: return undefined;
        }
      };
    },
  });
}

const prismaMock = {
  user: {
    findUnique: async () => ({ role: databaseRole, isActive: true, mustChangePassword: false }),
    count: async ({ where }: { where: { role: UserRole } }) => where.role === UserRole.ADMIN ? 0 : 1,
  },
  course: { count: async () => 1 },
  payment: { findMany: async () => [{ createdAt: new Date(0), reviewedAt: new Date(3_600_000) }] },
};

class FeatureEndpointTestModule {}
Module({
  controllers: [
    UsersController,
    CategoriesController,
    CoursesController,
    EnrollmentsController,
    NotificationsController,
    ProgressController,
    StatsController,
    TrainerApplicationsController,
    AdminInvitationsController,
    PaymentsController,
  ],
  providers: [
    { provide: PrismaService, useValue: prismaMock },
    { provide: StatsService, useValue: createServiceMock("stats") },
    { provide: UsersService, useValue: createServiceMock("users") },
    { provide: CategoriesService, useValue: createServiceMock("categories") },
    { provide: CoursesService, useValue: createServiceMock("courses") },
    { provide: EnrollmentsService, useValue: createServiceMock("enrollments") },
    { provide: NotificationsService, useValue: createServiceMock("notifications") },
    { provide: ProgressService, useValue: createServiceMock("progress") },
    { provide: TrainerApplicationsService, useValue: createServiceMock("trainerApplications") },
    { provide: AdminInvitationsService, useValue: createServiceMock("adminInvitations") },
    { provide: PaymentsService, useValue: createServiceMock("payments") },
    JwtAuthGuard,
    PasswordChangeGuard,
    RolesGuard,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})(FeatureEndpointTestModule);

const app = await NestFactory.create(FeatureEndpointTestModule, { logger: false });
let client: ReturnType<typeof supertest>;

before(async () => {
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address();
  if (!address || typeof address === "string") throw new Error("Feature test app did not bind to a TCP port");
  client = supertest(`http://127.0.0.1:${address.port}`);
});

after(async () => {
  await app.close();
});

beforeEach(() => {
  databaseRole = UserRole.ADMIN;
  serviceCalls = {};
});

function auth(role: UserRole = UserRole.ADMIN) {
  databaseRole = role;
  return `Bearer ${createAccessToken({ sub: testUserId, role })}`;
}

test("Users endpoints preserve pagination, public response wrappers, role access, and delete status", async () => {
  const listed = await client.get("/api/admin?page=2&pageSize=5").set("Authorization", auth());
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body, {
    users: [publicUser],
    pagination: { page: 2, pageSize: 5, total: 1, totalPages: 1 },
  });

  const denied = await client.get("/api/admin").set("Authorization", auth(UserRole.USER));
  assert.equal(denied.status, 403);

  const deleted = await client.delete("/api/admin/user-1").set("Authorization", auth());
  assert.equal(deleted.status, 204);
});

test("Categories and Courses endpoints validate bodies, preserve wrappers, and enforce role guards", async () => {
  const category = await client.post("/api/categories").set("Authorization", auth()).send({ name: " New Category " });
  assert.equal(category.status, 201);
  assert.deepEqual(category.body, { category: { id: "category-1", name: "New Category" } });

  const categoryForbidden = await client.post("/api/categories").set("Authorization", auth(UserRole.USER)).send({ name: "Valid" });
  assert.equal(categoryForbidden.status, 403);

  const course = await client.post("/api/courses")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ title: "Test Course", price: 15, categoryId: "category-1" });
  assert.equal(course.status, 201);
  assert.deepEqual(course.body, { course: { id: "course-1", title: "Test Course" } });
  assert.equal((serviceCalls["courses.create"][0][0] as { sub: string }).sub, testUserId);
});

test("Enrollment and Notification endpoints keep authenticated user context and 204 mutations", async () => {
  const enrollment = await client.post("/api/enrollments")
    .set("Authorization", auth(UserRole.USER))
    .send({ courseId: "course-1" });
  assert.equal(enrollment.status, 201);
  assert.deepEqual(enrollment.body, { enrollment: { id: "enrollment-1", courseId: "course-1" } });

  const marked = await client.patch("/api/notifications/read-all").set("Authorization", auth(UserRole.USER));
  assert.equal(marked.status, 204);
  assert.deepEqual(serviceCalls["notifications.markAllRead"][0], [testUserId]);
});

test("Progress video upload uses the video field and returns the expected success status", async () => {
  const response = await client.post("/api/progress/lessons/lesson-1/video")
    .set("Authorization", auth(UserRole.ADMIN))
    .attach("video", Buffer.from("synthetic video bytes"), {
      filename: "lesson.mp4",
      contentType: "video/mp4",
    });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    lesson: { id: "lesson-1", contentUrl: "https://example.test/video" },
  });
  assert.equal((serviceCalls["progress.uploadLessonVideo"][0][2] as Express.Multer.File).mimetype, "video/mp4");
});

test("Stats, Trainer Applications, and Admin Invitations preserve endpoint results and validation", async () => {
  const stats = await client.get("/api/stats").set("Authorization", auth());
  assert.equal(stats.status, 200);
  assert.deepEqual(stats.body, { learners: 1, courses: 1, trainers: 1, approvalHours: 1 });

  const application = await client.post("/api/trainer-applications")
    .set("Authorization", auth(UserRole.USER))
    .send({ motivation: "I have spent several years supporting and teaching learners." });
  assert.equal(application.status, 201);
  assert.deepEqual(application.body, { application: { id: "application-1", status: "PENDING" } });

  const invalidStatus = await client.get("/api/trainer-applications?status=INVALID").set("Authorization", auth());
  assert.equal(invalidStatus.status, 400);
  assert.deepEqual(invalidStatus.body, { message: "Invalid application status" });

  const accepted = await client.post("/api/admin-invitations/accept").send({
    token: "a".repeat(64),
    name: "Invited Admin",
    password: "StrongPass1!",
  });
  assert.equal(accepted.status, 200);
  assert.deepEqual(accepted.body, { user: publicUser });
});

test("Payments account and proof endpoints preserve explicit response status and output format", async () => {
  const account = await client.post("/api/payments/trainer/accounts")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ method: "BANK_TRANSFER", label: "Main", value: "1234567" });
  assert.equal(account.status, 200);
  assert.deepEqual(account.body, { account: { id: "trainer-account-1" } });

  const proof = await client.post("/api/payments/proof")
    .set("Authorization", auth(UserRole.USER))
    .attach("proof", Buffer.from("synthetic image bytes"), {
      filename: "proof.png",
      contentType: "image/png",
    });
  assert.equal(proof.status, 200);
  assert.deepEqual(proof.body, { proofId: "proof-1", proofUrl: "https://example.test/proof" });
});

test("Payment refund returns HTTP 200 and preserves the refund response contract", async () => {
  const response = await client.post("/api/payments/payment-1/refund")
    .set("Authorization", auth(UserRole.ADMIN))
    .send({
      refundReference: "REF-1",
      reason: "Approved refund request.",
      refundSent: true,
    });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    refund: { id: "refund-1", amount: "100", refundReference: "REF-1" },
    payment: { id: "payment-1", status: "REFUNDED" },
  });
});
