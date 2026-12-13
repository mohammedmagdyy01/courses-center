import { randomUUID } from "node:crypto";
import { Prisma, TrainerApplicationStatus, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
import type { UploadedFile } from "../../utils/uploaded-file.js";
import { TrainerApplicationsRepository } from "./trainer-applications.repository.js";
import type { CreateTrainerApplicationDto } from "./dto/create-trainer-application.dto.js";
import type { ReviewTrainerApplicationDto } from "./dto/review-trainer-application.dto.js";
import type { SubmitTrainerApplicationDto } from "./dto/submit-trainer-application.dto.js";
import type { UpdateTrainerApplicationDto } from "./dto/update-trainer-application.dto.js";
import { env } from "../../config/env.js";

const trainerDemoMaxBytes = 100 * 1024 * 1024;
const allowedDemoMimeTypes = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const editableStatuses: TrainerApplicationStatus[] = [TrainerApplicationStatus.DRAFT, TrainerApplicationStatus.PENDING];

export type TrainerApplicationActor = { sub: string; role: UserRole };

export class TrainerApplicationsService {
  constructor(
    private readonly repository: TrainerApplicationsRepository,
    private readonly videoStorage: VideoStorageService,
    private readonly requireEmailVerification: boolean = env.REQUIRE_EMAIL_VERIFICATION,
  ) {}

  async getMine(userId: string) {
    const application = await this.repository.findLatestForUser(userId);
    return application ? presentApplication(application) : null;
  }

  async createDraft(userId: string, input: CreateTrainerApplicationDto) {
    await this.ensureEligibleApplicant(userId);
    const latest = await this.repository.findLatestForUser(userId);
    if (latest && editableStatuses.includes(latest.status)) {
      throw new AppError(409, "You already have an editable trainer application");
    }

    try {
      return presentApplication(await this.repository.createDraft(userId, input));
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AppError(409, "You already have an editable trainer application");
      }
      throw error;
    }
  }

  async update(id: string, userId: string, input: UpdateTrainerApplicationDto) {
    const existing = await this.repository.findById(id);
    if (!existing || existing.userId !== userId) {
      throw new AppError(404, "Trainer application not found");
    }
    if (!editableStatuses.includes(existing.status) || existing.revision !== input.expectedRevision) {
      throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
    }
    const updatedMotivation = input.motivation === undefined ? existing.motivation : input.motivation;
    if (existing.status === TrainerApplicationStatus.PENDING && (updatedMotivation ?? "").trim().length < 30) {
      throw new AppError(400, "Motivation must be at least 30 characters");
    }
    if (Object.keys(input).every((key) => key === "expectedRevision")) {
      throw new AppError(400, "Provide at least one application field to update");
    }

    return presentApplication(await this.repository.updateProfile(id, userId, input));
  }

  async submit(id: string, userId: string, input: SubmitTrainerApplicationDto) {
    await this.ensureEligibleApplicant(userId);
    return presentApplication(await this.repository.submit(id, userId, input.expectedRevision));
  }

  list(status: TrainerApplicationStatus | undefined, page: number, pageSize: number) {
    return this.repository.list(status, page, pageSize).then(({ applications, total }) => ({
      applications: applications.map(presentApplication),
      total,
    }));
  }

  async review(id: string, reviewerId: string, input: ReviewTrainerApplicationDto) {
    const application = await this.repository.findById(id);
    if (!application) throw new AppError(404, "Trainer application not found");
    if (
      application.status !== TrainerApplicationStatus.PENDING ||
      application.revision !== input.expectedRevision
    ) {
      throw new AppError(409, "Application changed or has already been reviewed; refresh and try again");
    }

    const updated = await this.repository.review(
      id,
      reviewerId,
      input.status,
      input.reviewNote ?? null,
      input.expectedRevision,
      this.requireEmailVerification,
    );
    if (!updated) {
      throw new AppError(409, "Application changed while it was being reviewed; refresh and try again");
    }

    console.info(JSON.stringify({
      level: "info",
      event: "trainer_application_reviewed",
      applicationId: id,
      applicantId: application.userId,
      reviewerId,
      status: input.status,
      timestamp: new Date().toISOString(),
    }));

    return presentApplication(updated);
  }

  async uploadTeachingDemo(
    id: string,
    userId: string,
    expectedRevision: number,
    file: UploadedFile,
  ) {
    validateTeachingDemo(file);
    const publicId = `courses-center/trainer-application-demos/${id}/${randomUUID()}`;
    const { asset, uploadRevision } = await this.repository.beginDemoUpload(id, userId, expectedRevision, publicId);

    let metadata: Awaited<ReturnType<VideoStorageService["uploadTrainerApplicationDemo"]>>;
    try {
      metadata = await this.videoStorage.uploadTrainerApplicationDemo(file, publicId);
    } catch (error) {
      await this.scheduleDemoCleanup(asset.id);
      throw error;
    }

    let completed: Awaited<ReturnType<TrainerApplicationsRepository["completeDemoUpload"]>>;
    try {
      completed = await this.repository.completeDemoUpload(
        id,
        userId,
        asset.id,
        uploadRevision,
        {
          bytes: metadata.bytes,
          format: metadata.format,
          durationSeconds: metadata.durationSeconds,
        },
      );
    } catch (error) {
      await this.scheduleDemoCleanup(asset.id);
      throw error;
    }

    for (const replacedAsset of completed.replacedAssets) {
      await this.tryDeleteDemoAsset(replacedAsset.id, replacedAsset.publicId);
    }
    return presentApplication(completed.application);
  }

  async getTeachingDemoPlayback(id: string, actor: TrainerApplicationActor) {
    const application = await this.repository.findDemoForPlayback(id);
    if (!application || (actor.role !== UserRole.ADMIN && application.userId !== actor.sub)) {
      throw new AppError(404, "Trainer application not found");
    }
    const demo = application.demoAssets[0];
    if (!demo) throw new AppError(404, "Teaching demo not found");
    return {
      url: this.videoStorage.getSignedUrl(demo.publicId, "video", 5 * 60),
      expiresInSeconds: 5 * 60,
    };
  }

  async cleanupPendingDemoAssets(): Promise<void> {
    const assets = await this.repository.listDemoAssetsForCleanup();
    for (const asset of assets) {
      await this.tryDeleteDemoAsset(asset.id, asset.publicId);
    }
  }

  private async ensureEligibleApplicant(userId: string): Promise<void> {
    const user = await this.repository.findApplicant(userId);
    if (!user || !user.isActive) throw new AppError(403, "An active account is required");
    if (this.requireEmailVerification && !user.emailVerified) {
      throw new AppError(403, "Verify your email before applying");
    }
    if (user.role !== UserRole.USER) throw new AppError(409, "Only student accounts can apply to become trainers");
  }

  private async scheduleDemoCleanup(assetId: string): Promise<void> {
    try {
      await this.repository.markDemoCleanupPending(assetId);
    } catch {
      console.error(JSON.stringify({
        level: "error",
        event: "trainer_application_demo_cleanup_schedule_failed",
        assetId,
      }));
    }
  }

  private async tryDeleteDemoAsset(assetId: string, publicId: string): Promise<void> {
    try {
      await this.videoStorage.deleteTrainerApplicationDemo(publicId);
      await this.repository.markDemoAssetDeleted(assetId);
    } catch {
      console.error(JSON.stringify({
        level: "error",
        event: "trainer_application_demo_cleanup_pending",
        assetId,
      }));
    }
  }
}

function validateTeachingDemo(file: UploadedFile): void {
  if (!allowedDemoMimeTypes.has(file.mimetype)) {
    throw new AppError(400, "Only MP4, MOV, and WebM teaching demos are supported");
  }
  if (file.buffer.length === 0 || file.buffer.length > trainerDemoMaxBytes) {
    throw new AppError(400, "The teaching demo must be between 1 byte and 100 MB");
  }

  const isIsoBaseMedia = file.buffer.length >= 12 && file.buffer.toString("ascii", 4, 8) === "ftyp";
  const isWebm = file.buffer.length >= 4 &&
    file.buffer[0] === 0x1a &&
    file.buffer[1] === 0x45 &&
    file.buffer[2] === 0xdf &&
    file.buffer[3] === 0xa3;
  const mimeMatchesContent = file.mimetype === "video/webm" ? isWebm : isIsoBaseMedia;
  if (!mimeMatchesContent) {
    throw new AppError(400, "The teaching demo content does not match its file type");
  }
}

function presentApplication<T extends { demoAssets: Array<{
  id: string;
  bytes: number | null;
  format: string | null;
  durationSeconds: number | null;
  createdAt: Date;
}> }>(application: T) {
  const { demoAssets, ...profile } = application;
  const currentDemo = demoAssets[0];
  return {
    ...profile,
    teachingDemo: currentDemo
      ? {
          bytes: currentDemo.bytes,
          format: currentDemo.format,
          durationSeconds: currentDemo.durationSeconds,
          uploadedAt: currentDemo.createdAt,
        }
      : null,
  };
}

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
