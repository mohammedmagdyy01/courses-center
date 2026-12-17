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
const { AppError } = await import("../src/utils/app-error.js");
const { NotificationsService } = await import("../src/modules/notifications/notifications.service.js");
const { ProgressService } = await import("../src/modules/progress/progress.service.js");
const { TrainerApplicationsService } = await import("../src/modules/trainer-applications/trainer-applications.service.js");
const { AdminInvitationsService } = await import("../src/modules/admin-invitations/admin-invitations.service.js");
const { PaymentsService } = await import("../src/modules/payments/payments.service.js");
const { StatsService } = await import("../src/modules/stats/stats.service.js");
const { JwtAuthGuard } = await import("../src/common/auth/jwt-auth.guard.js");
const { PasswordChangeGuard } = await import("../src/common/auth/password-change.guard.js");
const { RolesGuard } = await import("../src/common/auth/roles.guard.js");
const { HttpExceptionFilter } = await import("../src/common/filters/http-exception.filter.js");
const { PrismaService } = await import("../src/infrastructure/prisma/prisma.service.js");
const { UsersController } = await import("../src/modules/users/users.controller.js");
const { CategoriesController } = await import("../src/modules/categories/categories.controller.js");
const { CoursesController } = await import("../src/modules/courses/courses.controller.js");
const { EnrollmentsController } = await import("../src/modules/enrollments/enrollments.controller.js");
const { NotificationsController } = await import("../src/modules/notifications/notifications.controller.js");
const { ProgressController } = await import("../src/modules/progress/progress.controller.js");
const { StatsController } = await import("../src/modules/stats/stats.controller.js");
const { TrainerApplicationsController } = await import("../src/modules/trainer-applications/trainer-applications.controller.js");
const { AdminInvitationsController } = await import("../src/modules/admin-invitations/admin-invitations.controller.js");
const { PaymentsController } = await import("../src/modules/payments/payments.controller.js");
const { CreatePaymentDto } = await import("../src/modules/payments/dto/create-payment.dto.js");
const { createGlobalValidationPipe } = await import("../src/common/validation/validation.pipe.js");

let databaseRole: UserRole = UserRole.ADMIN;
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
        case "users.createTrainer": return { ...publicUser, ...(args[0] as object), role: UserRole.TRAINER };
        case "users.updateUser":
        case "users.updateTrainer": return { ...publicUser, ...(args[1] as object) };
        case "categories.list": return [{ id: "category-1", name: "Category" }];
        case "categories.getById": return { id: args[0], name: "Category", _count: { courses: 0 } };
        case "categories.create": return { id: "category-1", name: (args[0] as { name: string }).name };
        case "categories.update": return { id: args[0], name: (args[1] as { name?: string }).name };
        case "courses.list": return { courses: [{ id: "course-1" }], total: 1 };
        case "courses.getById": return { id: args[0], isPublished: true };
        case "courses.create": return { id: "course-1", title: (args[1] as { title: string }).title };
        case "courses.update": return { id: args[0] };
        case "courses.finish": return { id: args[0], isFinished: true };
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
        case "trainerApplications.createDraft": return { id: "application-1", status: "DRAFT" };
        case "trainerApplications.submit": return { id: "application-1", status: "PENDING" };
        case "trainerApplications.list": return { applications: [{ id: "application-1" }], total: 45 };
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
        case "payments.uploadProof": return { proofToken: "proof-token-1", proofUrl: "https://example.test/proof" };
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
    findUnique: async () => ({ role: databaseRole, isActive: true, mustChangePassword: false, accessTokenVersion: 0 }),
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
app.useGlobalPipes(createGlobalValidationPipe());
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

function assertForbiddenWithoutServiceCall(response: { status: number }, serviceName: string) {
  assert.deepEqual(
    [response.status, serviceCalls[serviceName] === undefined],
    [403, true],
  );
}

test("compiled Nest controllers retain runtime DTO metadata", () => {
  const parameterTypes = Reflect.getMetadata("design:paramtypes", PaymentsController.prototype, "create") as unknown[];
  assert.equal(parameterTypes[1], CreatePaymentDto);
});

test("course finish endpoint is restricted to Trainers", async () => {
  const trainerResponse = await client.patch("/api/courses/course-1/finish")
    .set("Authorization", auth(UserRole.TRAINER));

  assert.equal(trainerResponse.status, 200);
  assert.deepEqual(trainerResponse.body, { course: { id: "course-1", isFinished: true } });
  assert.equal(serviceCalls["courses.finish"].length, 1);
  assert.equal(serviceCalls["courses.finish"][0][0], "course-1");

  for (const role of [UserRole.ADMIN, UserRole.USER]) {
    serviceCalls = {};
    const response = await client.patch("/api/courses/course-1/finish")
      .set("Authorization", auth(role));
    assertForbiddenWithoutServiceCall(response, "courses.finish");
  }
});

test("EnrollmentsService rejects manual activation and completion for Admins and Trainers", async () => {
  for (const role of [UserRole.ADMIN, UserRole.TRAINER]) {
    for (const status of ["ACTIVE", "COMPLETED"] as const) {
      const updateCalls: unknown[][] = [];
      const repository = {
        findById: async () => ({
          id: "enrollment-1",
          userId: "student-1",
          status: "PENDING_PAYMENT",
          course: { trainer: { id: "trainer-1" }, lessons: [] },
        }),
        updateStatus: async (...args: unknown[]) => {
          updateCalls.push(args);
          return { id: "enrollment-1", status };
        },
      };
      const service = new EnrollmentsService(
        repository as unknown as ConstructorParameters<typeof EnrollmentsService>[0],
        { create: async () => undefined } as unknown as ConstructorParameters<typeof EnrollmentsService>[1],
        { getSignedUrl: () => "signed-video-url" } as unknown as ConstructorParameters<typeof EnrollmentsService>[2],
      );
      const actor = {
        sub: role === UserRole.TRAINER ? "trainer-1" : "admin-1",
        role,
      };

      await assert.rejects(
        () => service.update("enrollment-1", actor, { status }),
        (error: unknown) => error instanceof AppError && error.statusCode === 403,
      );
      assert.deepEqual(updateCalls, []);
    }
  }
});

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

test("the global ValidationPipe rejects unknown fields with the standard 400 envelope", async () => {
  const response = await client.post("/api/categories")
    .set("Authorization", auth())
    .send({ name: "Valid Category", unexpected: true });

  assert.equal(response.status, 400);
  assert.equal(response.body.message, "Validation failed");
  const issue = response.body.issues.find((item: { path: string[] }) => item.path.includes("unexpected"));
  assert.ok(issue);
  assert.equal(typeof issue.code, "string");
  assert.equal(typeof issue.message, "string");
  assert.deepEqual(issue.path, ["unexpected"]);
  assert.deepEqual(Object.keys(issue).sort(), ["code", "message", "path"]);
  assert.equal(serviceCalls["categories.create"], undefined);
});

test("Admin trainer balance uses the requested trainer, defaults only when missing, and rejects blank IDs", async () => {
  const missing = await client.get("/api/payments/trainer/balance").set("Authorization", auth());
  assert.equal(missing.status, 200);
  assert.equal(serviceCalls["payments.getTrainerBalance"][0][0], testUserId);

  const empty = await client.get("/api/payments/trainer/balance?trainerId=").set("Authorization", auth());
  assert.equal(empty.status, 400);

  const whitespace = await client.get("/api/payments/trainer/balance?trainerId=%20%20").set("Authorization", auth());
  assert.equal(whitespace.status, 400);

  const selected = await client.get("/api/payments/trainer/balance?trainerId=trainer-42").set("Authorization", auth());
  assert.equal(selected.status, 200);
  assert.deepEqual(
    serviceCalls["payments.getTrainerBalance"].map((args) => args[0]),
    [testUserId, "trainer-42"],
  );
});

test("Trainer balance remains scoped to the authenticated trainer", async () => {
  const response = await client.get("/api/payments/trainer/balance?trainerId=another-trainer")
    .set("Authorization", auth(UserRole.TRAINER));
  assert.equal(response.status, 200);

  const empty = await client.get("/api/payments/trainer/balance?trainerId=")
    .set("Authorization", auth(UserRole.TRAINER));
  assert.equal(empty.status, 200);
  assert.deepEqual(serviceCalls["payments.getTrainerBalance"], [[testUserId], [testUserId]]);
});

test("payment DTOs enforce proof requirements and transform query pagination", async () => {
  const invalidPayment = await client.post("/api/payments")
    .set("Authorization", auth(UserRole.USER))
    .send({
      enrollmentId: "enrollment-1",
      platformPaymentAccountId: "platform-account-1",
      transactionRef: " TX-123 ",
      proofUrl: "https://example.test/untrusted-proof",
    });

  assert.equal(invalidPayment.status, 400);
  assert.equal(invalidPayment.body.message, "Validation failed");
  assert.ok(invalidPayment.body.issues.some((issue: { path: string[]; code: string }) =>
    issue.code === "paymentProofRequired" && issue.path.join(".") === "proofToken",
  ));
  assert.equal(serviceCalls["payments.create"], undefined);

  const spoofedPatch = await client.patch("/api/payments/platform/accounts/account-1")
    .set("Authorization", auth())
    .send({ __classValidation: "spoof", label: "Valid Label" });
  assert.equal(spoofedPatch.status, 400);
  assert.equal(spoofedPatch.body.message, "Validation failed");

  const emptyPatch = await client.patch("/api/payments/platform/accounts/account-1")
    .set("Authorization", auth())
    .send({});
  assert.equal(emptyPatch.status, 400);
  assert.equal(emptyPatch.body.message, "Validation failed");
  assert.equal(serviceCalls["payments.updatePlatformPaymentAccount"], undefined);

  const listed = await client.get("/api/payments?page=2&pageSize=5&search=%20invoice%20")
    .set("Authorization", auth());
  assert.equal(listed.status, 200);
  assert.deepEqual(serviceCalls["payments.list"][0].slice(1), [2, 5, "invoice"]);
});

test("platform commission HTTP validation accepts float-safe cents and rejects non-cent values", async () => {
  const acceptedAmount = 0.30000000000000004;
  const accepted = await client.put("/api/payments/platform/commission")
    .set("Authorization", auth())
    .send({ commissionPercent: acceptedAmount });

  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.commissionPercent, acceptedAmount);
  assert.equal(serviceCalls["payments.setPlatformCommission"].length, 1);
  assert.equal(
    (serviceCalls["payments.setPlatformCommission"][0][0] as { commissionPercent: number }).commissionPercent,
    acceptedAmount,
  );

  const rejected = await client.put("/api/payments/platform/commission")
    .set("Authorization", auth())
    .send({ commissionPercent: 1.005 });

  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.message, "Validation failed");
  assert.ok(rejected.body.issues.some((issue: { path: string[] }) => issue.path.join(".") === "commissionPercent"));
  assert.equal(serviceCalls["payments.setPlatformCommission"].length, 1);
});

test("trainer payout HTTP validation applies float-safe cent constraints before service calls", async () => {
  const acceptedAmount = 0.30000000000000004;
  const accepted = await client.post("/api/payments/trainer/payouts")
    .set("Authorization", auth())
    .send({
      trainerId: "trainer-1",
      payoutAccountId: "account-1",
      amount: acceptedAmount,
      transferReference: "REF-123",
    });

  assert.equal(accepted.status, 201);
  assert.equal(serviceCalls["payments.createTrainerPayout"].length, 1);
  assert.equal(
    (serviceCalls["payments.createTrainerPayout"][0][0] as { amount: number }).amount,
    acceptedAmount,
  );

  const rejected = await client.post("/api/payments/trainer/payouts")
    .set("Authorization", auth())
    .send({
      trainerId: "trainer-1",
      payoutAccountId: "account-1",
      amount: 1.005,
      transferReference: "REF-123",
    });

  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.message, "Validation failed");
  assert.ok(rejected.body.issues.some((issue: { path: string[] }) => issue.path.join(".") === "amount"));
  assert.equal(serviceCalls["payments.createTrainerPayout"].length, 1);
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

test("Trainer can still cancel an enrollment", async () => {
  const response = await client.patch("/api/enrollments/enrollment-1")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ status: "CANCELLED" });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { enrollment: { id: "enrollment-1", status: "CANCELLED" } });
  assert.equal(serviceCalls["enrollments.update"].length, 1);
});

test("Trainer cannot manually activate an enrollment", async () => {
  const response = await client.patch("/api/enrollments/enrollment-1")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ status: "ACTIVE" });

  assertForbiddenWithoutServiceCall(response, "enrollments.update");
});

test("Trainer cannot manually mark an enrollment completed", async () => {
  const response = await client.patch("/api/enrollments/enrollment-1")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ status: "COMPLETED" });

  assertForbiddenWithoutServiceCall(response, "enrollments.update");
});

test("Admin cannot manually activate an unpaid enrollment", async () => {
  const response = await client.patch("/api/enrollments/unpaid-enrollment")
    .set("Authorization", auth(UserRole.ADMIN))
    .send({ status: "ACTIVE" });

  assertForbiddenWithoutServiceCall(response, "enrollments.update");
});

test("Admin cannot manually mark an enrollment completed", async () => {
  const response = await client.patch("/api/enrollments/enrollment-1")
    .set("Authorization", auth(UserRole.ADMIN))
    .send({ status: "COMPLETED" });

  assertForbiddenWithoutServiceCall(response, "enrollments.update");
});

test("Admin payment approval reaches the existing review workflow over HTTP", async () => {
  const response = await client.patch("/api/payments/payment-1/review")
    .set("Authorization", auth(UserRole.ADMIN))
    .send({ status: "VERIFIED" });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { payment: { id: "payment-1", status: "VERIFIED" } });
  const [paymentId, actor, input] = serviceCalls["payments.review"][0];
  assert.equal(paymentId, "payment-1");
  assert.deepEqual(actor, { sub: testUserId, role: UserRole.ADMIN, mustChangePassword: false });
  assert.equal((input as { status: string }).status, "VERIFIED");
});

test("Trainer cannot reach the payment review workflow", async () => {
  const response = await client.patch("/api/payments/payment-1/review")
    .set("Authorization", auth(UserRole.TRAINER))
    .send({ status: "REJECTED", rejectionReason: "Unclear receipt" });

  assertForbiddenWithoutServiceCall(response, "payments.review");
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
  assert.deepEqual(application.body, { application: { id: "application-1", status: "DRAFT" } });
  assert.equal(serviceCalls["trainerApplications.createDraft"].length, 1);

  serviceCalls = {};
  const forbiddenList = await client.get("/api/trainer-applications")
    .set("Authorization", auth(UserRole.USER));
  assertForbiddenWithoutServiceCall(forbiddenList, "trainerApplications.list");

  const paginatedList = await client.get("/api/trainer-applications?page=2&pageSize=20")
    .set("Authorization", auth(UserRole.ADMIN));
  assert.equal(paginatedList.status, 200);
  assert.deepEqual(paginatedList.body.pagination, { page: 2, pageSize: 20, total: 45, totalPages: 3 });
  assert.deepEqual(serviceCalls["trainerApplications.list"][0], [undefined, 2, 20]);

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

test("Admin invitation HTTP validation accepts a 128-character token and rejects 129 characters", async () => {
  const maximumLengthToken = await client.post("/api/admin-invitations/accept").send({
    token: "a".repeat(128),
    name: "Invited Admin",
    password: "StrongPass1!",
  });

  assert.equal(maximumLengthToken.status, 200);
  assert.equal(serviceCalls["adminInvitations.accept"].length, 1);
  assert.equal(
    (serviceCalls["adminInvitations.accept"][0][0] as { token: string }).token.length,
    128,
  );

  const oversizedToken = await client.post("/api/admin-invitations/accept").send({
    token: "a".repeat(129),
    name: "Invited Admin",
    password: "StrongPass1!",
  });

  assert.equal(oversizedToken.status, 400);
  assert.equal(oversizedToken.body.message, "Validation failed");
  assert.equal(serviceCalls["adminInvitations.accept"].length, 1);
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
  assert.deepEqual(proof.body, { proofToken: "proof-token-1", proofUrl: "https://example.test/proof" });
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
