import { Prisma, TrainerApplicationStatus, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { TrainerApplicationsRepository } from "./trainer-applications.repository.js";
import type { CreateTrainerApplicationDto } from "./dto/create-trainer-application.dto.js";
import type { ReviewTrainerApplicationDto } from "./dto/review-trainer-application.dto.js";

export class TrainerApplicationsService {
  constructor(private readonly repository: TrainerApplicationsRepository) {}

  async getMine(userId: string) {
    return this.repository.findLatestForUser(userId);
  }

  async submit(userId: string, input: CreateTrainerApplicationDto) {
    const user = await this.repository.findApplicant(userId);
    if (!user || !user.isActive) throw new AppError(403, "An active account is required");
    if (!user.emailVerified) throw new AppError(403, "Verify your email before applying");
    if (user.role !== UserRole.USER) throw new AppError(409, "Only student accounts can apply to become trainers");

    const latest = await this.repository.findLatestForUser(userId);
    if (latest?.status === TrainerApplicationStatus.PENDING) {
      throw new AppError(409, "You already have a pending trainer application");
    }

    try {
      return await this.repository.create(userId, input);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AppError(409, "You already have a pending trainer application");
      }
      throw error;
    }
  }

  list(status?: TrainerApplicationStatus) {
    return this.repository.list(status);
  }

  async review(id: string, reviewerId: string, input: ReviewTrainerApplicationDto) {
    const application = await this.repository.findById(id);
    if (!application) throw new AppError(404, "Trainer application not found");
    if (application.status !== TrainerApplicationStatus.PENDING) {
      throw new AppError(409, "This application has already been reviewed");
    }

    const updated = await this.repository.review(
      id,
      reviewerId,
      input.status,
      input.reviewNote ?? null,
    );
    if (!updated) throw new AppError(409, "Application changed while it was being reviewed; refresh and try again");

    console.info(JSON.stringify({
      level: "info",
      event: "trainer_application_reviewed",
      applicationId: id,
      applicantId: application.userId,
      reviewerId,
      status: input.status,
      timestamp: new Date().toISOString(),
    }));

    return updated;
  }
}

function isUniqueConstraintError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
