import assert from "node:assert/strict";
import { TrainerApplicationStatus, UserRole } from "@prisma/client";
import { test } from "node:test";
import { AppError } from "../src/utils/app-error.js";
import { VideoStorageService } from "../src/infrastructure/storage/video-storage.service.js";
import { TrainerApplicationsRepository } from "../src/modules/trainer-applications/trainer-applications.repository.js";
import { TrainerApplicationsService } from "../src/modules/trainer-applications/trainer-applications.service.js";

test("submission without an active teaching demo is rejected before changing status", async () => {
  let updateCalls = 0;
  const transaction = {
    trainerApplication: {
      findUnique: async () => ({
        id: "application-1",
        userId: "user-1",
        status: TrainerApplicationStatus.DRAFT,
        revision: 3,
        motivation: "A sufficiently long motivation statement for review.",
        demoAssets: [],
      }),
      updateMany: async () => {
        updateCalls += 1;
        return { count: 1 };
      },
    },
  };
  const database = {
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as ConstructorParameters<typeof TrainerApplicationsRepository>[0];
  const repository = new TrainerApplicationsRepository(database);

  await assert.rejects(
    repository.submit("application-1", "user-1", 3),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(updateCalls, 0);
});

test("application profile editing enforces ownership and optimistic revision", async () => {
  const existing = {
    id: "application-1",
    userId: "owner-1",
    status: TrainerApplicationStatus.PENDING,
    revision: 4,
    motivation: "A sufficiently long motivation statement for review.",
    demoAssets: [],
  };
  let updates = 0;
  const repository = {
    findById: async () => existing,
    updateProfile: async () => {
      updates += 1;
      return existing;
    },
  } as unknown as TrainerApplicationsRepository;
  const service = new TrainerApplicationsService(repository, {} as VideoStorageService);

  await assert.rejects(
    service.update("application-1", "another-user", { expectedRevision: 4, professionalBio: "Updated bio" }),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );
  await assert.rejects(
    service.update("application-1", "owner-1", { expectedRevision: 3, professionalBio: "Updated bio" }),
    (error: unknown) => error instanceof AppError && error.statusCode === 409,
  );
  assert.equal(updates, 0);
});

test("rejected applicants start a fresh draft and existing editable applications block duplicates", async () => {
  let createdInput: unknown;
  const rejected = {
    id: "rejected-application",
    userId: "user-1",
    status: TrainerApplicationStatus.REJECTED,
    revision: 1,
  };
  const freshDraft = {
    id: "new-application",
    userId: "user-1",
    status: TrainerApplicationStatus.DRAFT,
    revision: 0,
    motivation: "New application motivation with enough context.",
    experience: null,
    demoAssets: [],
  };
  let latest: typeof rejected | typeof freshDraft = rejected;
  let createCalls = 0;
  const repository = {
    findApplicant: async () => ({ isActive: true, emailVerified: true, role: UserRole.USER }),
    findLatestForUser: async () => latest,
    createDraft: async (_userId: string, input: unknown) => {
      createdInput = input;
      createCalls += 1;
      return freshDraft;
    },
  } as unknown as TrainerApplicationsRepository;
  const service = new TrainerApplicationsService(repository, {} as VideoStorageService);
  const payload = { motivation: "New application motivation with enough context.", expertise: ["New topic"] };

  const created = await service.createDraft("user-1", payload);
  assert.equal(created.id, "new-application");
  assert.deepEqual(createdInput, payload);
  assert.notEqual(created.id, rejected.id);
  latest = freshDraft;
  await assert.rejects(
    service.createDraft("user-1", payload),
    (error: unknown) => error instanceof AppError && error.statusCode === 409,
  );
  assert.equal(createCalls, 1);
});

test("Trainer Application eligibility follows email verification configuration", async () => {
  const repository = {
    findApplicant: async () => ({
      isActive: true,
      emailVerified: false,
      role: UserRole.USER,
    }),
    findLatestForUser: async () => null,
    createDraft: async () => ({
      id: "application-1",
      userId: "user-1",
      status: TrainerApplicationStatus.DRAFT,
      revision: 0,
      motivation: "A sufficiently long motivation statement for review.",
      experience: null,
      demoAssets: [],
    }),
  } as unknown as TrainerApplicationsRepository;

  const disabledService = new TrainerApplicationsService(repository, {} as VideoStorageService, false);
  await disabledService.createDraft("user-1", {
    motivation: "A sufficiently long motivation statement for review.",
  });

  const enabledService = new TrainerApplicationsService(repository, {} as VideoStorageService, true);
  await assert.rejects(
    enabledService.createDraft("user-1", {
      motivation: "A sufficiently long motivation statement for review.",
    }),
    (error: unknown) => error instanceof AppError &&
      error.statusCode === 403 &&
      error.message.includes("Verify your email"),
  );
});

test("stale Admin review revisions are rejected before review or promotion", async () => {
  let reviewCalls = 0;
  const repository = {
    findById: async () => ({
      id: "application-1",
      userId: "user-1",
      status: TrainerApplicationStatus.PENDING,
      revision: 6,
      demoAssets: [],
    }),
    review: async () => {
      reviewCalls += 1;
      return null;
    },
  } as unknown as TrainerApplicationsRepository;
  const service = new TrainerApplicationsService(repository, {} as VideoStorageService);

  await assert.rejects(
    service.review("application-1", "admin-1", {
      status: "APPROVED",
      reviewNote: null,
      expectedRevision: 5,
    }),
    (error: unknown) => error instanceof AppError && error.statusCode === 409,
  );
  assert.equal(reviewCalls, 0);
});

test("Admin approval promotes the eligible applicant inside the review transaction", async () => {
  const calls: string[] = [];
  const pending = {
    id: "application-1",
    userId: "user-1",
    status: TrainerApplicationStatus.PENDING,
    revision: 6,
  };
  const approved = { ...pending, status: TrainerApplicationStatus.APPROVED, revision: 7 };
  let applicationReadCount = 0;
  const transaction = {
    trainerApplication: {
      findUnique: async () => {
        applicationReadCount += 1;
        calls.push(applicationReadCount === 1 ? "application.read" : "application.result");
        return applicationReadCount === 1 ? pending : approved;
      },
      updateMany: async (input: { data: { status: TrainerApplicationStatus } }) => {
        calls.push(`application.review:${input.data.status}`);
        return { count: 1 };
      },
    },
    trainerApplicationDemoAsset: { findFirst: async () => null },
    user: {
      updateMany: async () => {
        calls.push("user.promote");
        return { count: 1 };
      },
    },
  };
  const database = {
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as ConstructorParameters<typeof TrainerApplicationsRepository>[0];
  const repository = new TrainerApplicationsRepository(database);

  const result = await repository.review(
    "application-1",
    "admin-1",
    TrainerApplicationStatus.APPROVED,
    null,
    6,
  );
  assert.equal(result?.status, TrainerApplicationStatus.APPROVED);
  assert.deepEqual(calls, [
    "application.read",
    "application.review:APPROVED",
    "user.promote",
    "application.result",
  ]);
});

test("teaching demo upload rejects invalid file signatures before storage", async () => {
  let uploadStarted = false;
  const repository = {
    beginDemoUpload: async () => {
      uploadStarted = true;
      return { asset: { id: "asset-1" }, uploadRevision: 1 };
    },
  } as unknown as TrainerApplicationsRepository;
  const storage = {
    uploadTrainerApplicationDemo: async () => {
      uploadStarted = true;
      throw new Error("Should not be called for invalid content");
    },
  } as unknown as VideoStorageService;
  const service = new TrainerApplicationsService(repository, storage);
  const file = {
    mimetype: "video/mp4",
    buffer: Buffer.from("not a video"),
  };

  await assert.rejects(
    service.uploadTeachingDemo("application-1", "user-1", 0, file),
    (error: unknown) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(uploadStarted, false);
});

test("demo replacement survives Cloudinary cleanup failure without exposing provider IDs", async () => {
  const calls: string[] = [];
  const application = {
    id: "application-1",
    status: TrainerApplicationStatus.DRAFT,
    demoAssets: [{
      id: "new-asset",
      publicId: "private/new-public-id",
      bytes: 16,
      format: "mp4",
      durationSeconds: 12,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    }],
  };
  const repository = {
    beginDemoUpload: async () => ({ asset: { id: "new-asset" }, uploadRevision: 1 }),
    completeDemoUpload: async (_id: string, _userId: string, _assetId: string, _revision: number, metadata: { bytes: number }) => {
      calls.push(`persisted:${metadata.bytes}`);
      return {
        application,
        replacedAssets: [{ id: "old-asset", publicId: "private/old-public-id" }],
      };
    },
    markDemoAssetDeleted: async () => {
      calls.push("marked-deleted");
    },
  } as unknown as TrainerApplicationsRepository;
  const storage = {
    uploadTrainerApplicationDemo: async () => ({
      publicId: "private/new-public-id",
      bytes: 16,
      format: "mp4",
      durationSeconds: 12,
    }),
    deleteTrainerApplicationDemo: async (publicId: string) => {
      calls.push(`delete:${publicId}`);
      throw new Error("provider details must not be logged");
    },
  } as unknown as VideoStorageService;
  const service = new TrainerApplicationsService(repository, storage);
  const fileBuffer = Buffer.alloc(16);
  fileBuffer.write("ftyp", 4, "ascii");
  const previousError = console.error;
  const errorLogs: string[] = [];
  console.error = (...values: unknown[]) => errorLogs.push(values.map(String).join(" "));

  try {
    const result = await service.uploadTeachingDemo("application-1", "user-1", 0, {
      mimetype: "video/mp4",
      buffer: fileBuffer,
    });
    assert.equal(result.teachingDemo?.bytes, 16);
    assert.equal(JSON.stringify(result).includes("private/"), false);
    assert.deepEqual(calls, ["persisted:16", "delete:private/old-public-id"]);
    assert.equal(errorLogs.length, 1);
    assert.equal(errorLogs[0].includes("provider details"), false);
  } finally {
    console.error = previousError;
  }
});

test("demo playback is owner/admin-only and uses authenticated signed delivery", async () => {
  let requestedPublicId = "";
  const repository = {
    findDemoForPlayback: async () => ({
      userId: "owner-1",
      demoAssets: [{ publicId: "private/demo-id" }],
    }),
  } as unknown as TrainerApplicationsRepository;
  const storage = {
    getSignedUrl: (publicId: string, resourceType: "video") => {
      assert.equal(resourceType, "video");
      requestedPublicId = publicId;
      return "https://signed.example/video";
    },
  } as unknown as VideoStorageService;
  const service = new TrainerApplicationsService(repository, storage);

  await assert.rejects(
    service.getTeachingDemoPlayback("application-1", { sub: "other-user", role: UserRole.USER }),
    (error: unknown) => error instanceof AppError && error.statusCode === 404,
  );
  assert.equal(requestedPublicId, "");
  assert.deepEqual(
    await service.getTeachingDemoPlayback("application-1", { sub: "owner-1", role: UserRole.USER }),
    { url: "https://signed.example/video" },
  );
  assert.equal(requestedPublicId, "private/demo-id");
  assert.deepEqual(
    await service.getTeachingDemoPlayback("application-1", { sub: "admin-1", role: UserRole.ADMIN }),
    { url: "https://signed.example/video" },
  );
});

test("admin queue repository applies requested pagination instead of a fixed result cap", async () => {
  let query: { skip: number; take: number } | undefined;
  const transaction = {
    trainerApplication: {
      findMany: async (input: { skip: number; take: number }) => {
        query = input;
        return [];
      },
      count: async () => 45,
    },
  };
  const database = {
    $transaction: async (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  } as unknown as ConstructorParameters<typeof TrainerApplicationsRepository>[0];
  const repository = new TrainerApplicationsRepository(database);

  assert.deepEqual(await repository.list(TrainerApplicationStatus.PENDING, 2, 20), { applications: [], total: 45 });
  assert.equal(query?.skip, 20);
  assert.equal(query?.take, 20);
});
