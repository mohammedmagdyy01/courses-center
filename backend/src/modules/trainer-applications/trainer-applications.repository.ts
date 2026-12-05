import { PrismaClient, TrainerApplicationStatus, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import type { CreateTrainerApplicationDto } from "./dto/create-trainer-application.dto.js";

const applicationInclude = {
  user: { select: { id: true, name: true, email: true, role: true, emailVerified: true, isActive: true } },
  reviewedBy: { select: { id: true, name: true } },
} as const;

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

  create(userId: string, input: CreateTrainerApplicationDto) {
    return this.database.trainerApplication.create({
      data: { userId, motivation: input.motivation, experience: input.experience },
      include: applicationInclude,
    });
  }

  list(status?: TrainerApplicationStatus) {
    return this.database.trainerApplication.findMany({
      where: status ? { status } : undefined,
      include: applicationInclude,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
  }

  findById(id: string) {
    return this.database.trainerApplication.findUnique({ where: { id }, include: applicationInclude });
  }

  async review(id: string, reviewedById: string, status: TrainerApplicationStatus, reviewNote: string | null) {
    return this.database.$transaction(async (transaction) => {
      const application = await transaction.trainerApplication.findUnique({ where: { id } });
      if (!application || application.status !== "PENDING") return null;

      const updated = await transaction.trainerApplication.updateMany({
        where: { id, status: TrainerApplicationStatus.PENDING },
        data: { status, reviewNote, reviewedAt: new Date(), reviewedById },
      });
      if (updated.count !== 1) return null;

      if (status === TrainerApplicationStatus.APPROVED) {
        const promoted = await transaction.user.updateMany({
          where: { id: application.userId, role: UserRole.USER, isActive: true, emailVerified: true },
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
