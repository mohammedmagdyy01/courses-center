import { Prisma, PrismaClient, TrainerApplicationDemoAssetStatus, TrainerApplicationStatus, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import type { CreateTrainerApplicationDto } from "./dto/create-trainer-application.dto.js";
import type { UpdateTrainerApplicationDto } from "./dto/update-trainer-application.dto.js";
import { env } from "../../config/env.js";

const applicationInclude = {
  user: { select: { id: true, name: true, email: true, role: true, emailVerified: true, isActive: true } },
  reviewedBy: { select: { id: true, name: true } },
  education: { orderBy: { sortOrder: "asc" as const } },
  workExperience: { orderBy: { sortOrder: "asc" as const } },
  portfolio: { orderBy: { sortOrder: "asc" as const } },
  demoAssets: {
    where: { isCurrent: true, status: TrainerApplicationDemoAssetStatus.ACTIVE },
    select: { id: true, bytes: true, format: true, durationSeconds: true, createdAt: true },
  },
} as const;

const editableStatuses: TrainerApplicationStatus[] = [TrainerApplicationStatus.DRAFT, TrainerApplicationStatus.PENDING];

export class TrainerApplicationsRepository {
  constructor(private readonly database: PrismaClient) {}

  findApplicant(userId: string) {
    return this.database.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true, emailVerified: true },
    });
  }

  findLatestForUser(userId: string) {
    return this.database.trainerApplication.findFirst({
      where: { userId },
      include: applicationInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  createDraft(userId: string, input: CreateTrainerApplicationDto) {
    return this.database.trainerApplication.create({
      data: {
        userId,
        motivation: input.motivation ?? "",
        experience: input.experience ?? null,
        professionalBio: input.professionalBio ?? null,
        teachingExperienceDuration: input.teachingExperienceDuration ?? null,
        teachingExperienceDescription: input.teachingExperienceDescription ?? null,
        linkedinUrl: input.linkedinUrl ?? null,
        githubUrl: input.githubUrl ?? null,
        websiteUrl: input.websiteUrl ?? null,
        expertise: input.expertise ?? [],
        ...(input.education ? {
          education: {
            create: input.education.map((entry, sortOrder) => ({ ...entry, sortOrder })),
          },
        } : {}),
        ...(input.workExperience ? {
          workExperience: {
            create: input.workExperience.map((entry, sortOrder) => ({
              ...entry,
              startDate: new Date(entry.startDate),
              endDate: entry.endDate ? new Date(entry.endDate) : null,
              sortOrder,
            })),
          },
        } : {}),
        ...(input.portfolio ? {
          portfolio: {
            create: input.portfolio.map((entry, sortOrder) => ({ ...entry, sortOrder })),
          },
        } : {}),
      },
      include: applicationInclude,
    });
  }

  async updateProfile(id: string, userId: string, input: UpdateTrainerApplicationDto) {
    return this.database.$transaction(async (transaction) => {
      const current = await transaction.trainerApplication.findUnique({ where: { id } });
      if (!current || current.userId !== userId) {
        throw new AppError(404, "Trainer application not found");
      }
      if (!editableStatuses.includes(current.status) || current.revision !== input.expectedRevision) {
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }

      const data: Prisma.TrainerApplicationUpdateManyMutationInput = {
        ...(input.motivation !== undefined ? { motivation: input.motivation ?? "" } : {}),
        ...(input.experience !== undefined ? { experience: input.experience } : {}),
        ...(input.professionalBio !== undefined ? { professionalBio: input.professionalBio } : {}),
        ...(input.teachingExperienceDuration !== undefined
          ? { teachingExperienceDuration: input.teachingExperienceDuration }
          : {}),
        ...(input.teachingExperienceDescription !== undefined
          ? { teachingExperienceDescription: input.teachingExperienceDescription }
          : {}),
        ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl } : {}),
        ...(input.githubUrl !== undefined ? { githubUrl: input.githubUrl } : {}),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
        ...(input.expertise !== undefined ? { expertise: input.expertise } : {}),
        revision: { increment: 1 },
      };
      const update = await transaction.trainerApplication.updateMany({
        where: { id, userId, status: { in: editableStatuses }, revision: input.expectedRevision },
        data,
      });
      if (update.count !== 1) {
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }

      if (input.education !== undefined) {
        await transaction.trainerApplicationEducation.deleteMany({ where: { applicationId: id } });
        if (input.education.length > 0) {
          await transaction.trainerApplicationEducation.createMany({
            data: input.education.map((entry, sortOrder) => ({ ...entry, applicationId: id, sortOrder })),
          });
        }
      }
      if (input.workExperience !== undefined) {
        await transaction.trainerApplicationWorkExperience.deleteMany({ where: { applicationId: id } });
        if (input.workExperience.length > 0) {
          await transaction.trainerApplicationWorkExperience.createMany({
            data: input.workExperience.map((entry, sortOrder) => ({
              ...entry,
              applicationId: id,
              startDate: new Date(entry.startDate),
              endDate: entry.endDate ? new Date(entry.endDate) : null,
              sortOrder,
            })),
          });
        }
      }
      if (input.portfolio !== undefined) {
        await transaction.trainerApplicationPortfolio.deleteMany({ where: { applicationId: id } });
        if (input.portfolio.length > 0) {
          await transaction.trainerApplicationPortfolio.createMany({
            data: input.portfolio.map((entry, sortOrder) => ({ ...entry, applicationId: id, sortOrder })),
          });
        }
      }

      return transaction.trainerApplication.findUniqueOrThrow({ where: { id }, include: applicationInclude });
    });
  }

  async submit(id: string, userId: string, expectedRevision: number) {
    return this.database.$transaction(async (transaction) => {
      const application = await transaction.trainerApplication.findUnique({
        where: { id },
        include: {
          demoAssets: {
            where: { isCurrent: true, status: TrainerApplicationDemoAssetStatus.ACTIVE },
            select: { id: true },
          },
        },
      });
      if (!application || application.userId !== userId) {
        throw new AppError(404, "Trainer application not found");
      }
      if (application.status !== TrainerApplicationStatus.DRAFT || application.revision !== expectedRevision) {
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }
      if (application.motivation.trim().length < 30) {
        throw new AppError(400, "Motivation must be at least 30 characters");
      }
      if (application.demoAssets.length === 0) {
        throw new AppError(400, "Upload a teaching demo before submitting your application");
      }

      const updated = await transaction.trainerApplication.updateMany({
        where: { id, userId, status: TrainerApplicationStatus.DRAFT, revision: expectedRevision },
        data: {
          status: TrainerApplicationStatus.PENDING,
          revision: { increment: 1 },
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }
      return transaction.trainerApplication.findUniqueOrThrow({ where: { id }, include: applicationInclude });
    });
  }

  list(status: TrainerApplicationStatus | undefined, page: number, pageSize: number) {
    const where = status === undefined ? undefined : { status };
    return this.database.$transaction(async (transaction) => {
      const [applications, total] = await Promise.all([
        transaction.trainerApplication.findMany({
          where,
          include: applicationInclude,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        transaction.trainerApplication.count({ where }),
      ]);
      return { applications, total };
    });
  }

  findById(id: string) {
    return this.database.trainerApplication.findUnique({ where: { id }, include: applicationInclude });
  }

  findDemoForPlayback(id: string) {
    return this.database.trainerApplication.findUnique({
      where: { id },
      include: {
        demoAssets: {
          where: { isCurrent: true, status: TrainerApplicationDemoAssetStatus.ACTIVE },
          select: { publicId: true },
        },
      },
    });
  }

  async beginDemoUpload(id: string, userId: string, expectedRevision: number, publicId: string) {
    return this.database.$transaction(async (transaction) => {
      const updated = await transaction.trainerApplication.updateMany({
        where: { id, userId, status: { in: editableStatuses }, revision: expectedRevision },
        data: { revision: { increment: 1 } },
      });
      if (updated.count !== 1) {
        const application = await transaction.trainerApplication.findUnique({ where: { id }, select: { userId: true } });
        if (!application || application.userId !== userId) {
          throw new AppError(404, "Trainer application not found");
        }
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }
      const asset = await transaction.trainerApplicationDemoAsset.create({
        data: { applicationId: id, publicId },
      });
      return { asset, uploadRevision: expectedRevision + 1 };
    });
  }

  async completeDemoUpload(
    id: string,
    userId: string,
    assetId: string,
    uploadRevision: number,
    metadata: { bytes: number; format: string; durationSeconds: number | null },
  ) {
    return this.database.$transaction(async (transaction) => {
      const applicationUpdate = await transaction.trainerApplication.updateMany({
        where: { id, userId, status: { in: editableStatuses }, revision: uploadRevision },
        data: { revision: { increment: 1 } },
      });
      if (applicationUpdate.count !== 1) {
        throw new AppError(409, "Application changed or is no longer editable; refresh and try again");
      }

      const existing = await transaction.trainerApplicationDemoAsset.findMany({
        where: {
          applicationId: id,
          isCurrent: true,
          status: TrainerApplicationDemoAssetStatus.ACTIVE,
        },
        select: { id: true, publicId: true },
      });
      await transaction.trainerApplicationDemoAsset.updateMany({
        where: { applicationId: id, isCurrent: true },
        data: { isCurrent: false, status: TrainerApplicationDemoAssetStatus.DELETE_PENDING },
      });
      const activated = await transaction.trainerApplicationDemoAsset.updateMany({
        where: {
          id: assetId,
          applicationId: id,
          status: TrainerApplicationDemoAssetStatus.UPLOADING,
        },
        data: {
          ...metadata,
          status: TrainerApplicationDemoAssetStatus.ACTIVE,
          isCurrent: true,
        },
      });
      if (activated.count !== 1) {
        throw new AppError(409, "Teaching demo upload could not be attached to this application");
      }

      return {
        application: await transaction.trainerApplication.findUniqueOrThrow({
          where: { id },
          include: applicationInclude,
        }),
        replacedAssets: existing,
      };
    });
  }

  markDemoCleanupPending(assetId: string) {
    return this.database.trainerApplicationDemoAsset.updateMany({
      where: {
        id: assetId,
        status: { in: [TrainerApplicationDemoAssetStatus.UPLOADING, TrainerApplicationDemoAssetStatus.ACTIVE] },
      },
      data: { isCurrent: false, status: TrainerApplicationDemoAssetStatus.DELETE_PENDING },
    });
  }

  listDemoAssetsForCleanup() {
    return this.database.trainerApplicationDemoAsset.findMany({
      where: {
        OR: [
          { status: TrainerApplicationDemoAssetStatus.DELETE_PENDING },
          { status: TrainerApplicationDemoAssetStatus.ACTIVE, applicationId: null },
        ],
      },
      select: { id: true, publicId: true },
      orderBy: { updatedAt: "asc" },
      take: 50,
    });
  }

  markDemoAssetDeleted(assetId: string) {
    return this.database.trainerApplicationDemoAsset.updateMany({
      where: {
        id: assetId,
        status: { in: [TrainerApplicationDemoAssetStatus.DELETE_PENDING, TrainerApplicationDemoAssetStatus.ACTIVE] },
      },
      data: { status: TrainerApplicationDemoAssetStatus.DELETED },
    });
  }

  async review(
    id: string,
    reviewedById: string,
    status: TrainerApplicationStatus,
    reviewNote: string | null,
    expectedRevision: number,
    requireEmailVerification: boolean = env.REQUIRE_EMAIL_VERIFICATION,
  ) {
    return this.database.$transaction(async (transaction) => {
      const application = await transaction.trainerApplication.findUnique({ where: { id } });
      if (!application) return null;
      if (
        application.status !== TrainerApplicationStatus.PENDING ||
        application.revision !== expectedRevision
      ) {
        return null;
      }
      const uploadingAsset = await transaction.trainerApplicationDemoAsset.findFirst({
        where: { applicationId: id, status: TrainerApplicationDemoAssetStatus.UPLOADING },
        select: { id: true },
      });
      if (uploadingAsset) return null;

      const updated = await transaction.trainerApplication.updateMany({
        where: { id, status: TrainerApplicationStatus.PENDING, revision: expectedRevision },
        data: {
          status,
          reviewNote,
          reviewedAt: new Date(),
          reviewedById,
          revision: { increment: 1 },
        },
      });
      if (updated.count !== 1) return null;

      if (status === TrainerApplicationStatus.APPROVED) {
        const promoted = await transaction.user.updateMany({
          where: {
            id: application.userId,
            role: UserRole.USER,
            isActive: true,
            ...(requireEmailVerification ? { emailVerified: true } : {}),
          },
          data: { role: UserRole.TRAINER },
        });
        if (promoted.count !== 1) {
          throw new AppError(409, "Applicant is no longer eligible for trainer approval");
        }
      }

      return transaction.trainerApplication.findUnique({ where: { id }, include: applicationInclude });
    });
  }
}
