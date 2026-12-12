import { NotificationType, Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { retrySerializableTransaction } from "../../infrastructure/prisma/prisma-transaction-retry.js";

const paymentInclude = {
  paymentAccount: true,
  platformPaymentAccount: true,
  refund: { include: { processedBy: { select: { id: true, name: true } } } },
  enrollment: {
    include: {
      user: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true, price: true, trainerId: true } },
    },
  },
} satisfies Prisma.PaymentInclude;

export type PaymentWithRelations = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude;
}>;

export class PaymentsRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(where: Prisma.PaymentWhereInput, page: number, pageSize: number, search: string) {
    const searchWhere = search ? { OR: [{ transactionRef: { contains: search, mode: "insensitive" as const } }, { enrollment: { user: { name: { contains: search, mode: "insensitive" as const } } } }, { enrollment: { course: { title: { contains: search, mode: "insensitive" as const } } } }] } : {};
    return Promise.all([
      this.database.payment.findMany({ where: { AND: [where, searchWhere] }, include: paymentInclude, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      this.database.payment.count({ where: { AND: [where, searchWhere] } }),
    ]).then(([payments, total]) => ({ payments, total }));
  }

  findById(id: string): Promise<PaymentWithRelations | null> {
    return this.database.payment.findUnique({ where: { id }, include: paymentInclude });
  }

  findEnrollmentById(id: string) {
    return this.database.enrollment.findUnique({
      where: { id },
      include: {
        user: { select: { id: true } },
        course: { select: { price: true, trainerId: true } },
      },
    });
  }

  findPlatformPaymentAccounts() {
    return this.database.platformPaymentAccount.findMany({
      where: { isActive: true },
      orderBy: { method: "asc" },
    });
  }

  listPlatformPaymentAccounts() {
    return this.database.platformPaymentAccount.findMany({ orderBy: [{ isActive: "desc" }, { method: "asc" }] });
  }

  createPlatformPaymentAccount(data: {
    method: "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH";
    label: string;
    value: string;
    accountName?: string | null;
    instructions?: string | null;
    isActive?: boolean;
  }) {
    return this.database.platformPaymentAccount.create({ data });
  }

  updatePlatformPaymentAccount(id: string, data: {
    method?: "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH";
    label?: string;
    value?: string;
    accountName?: string | null;
    instructions?: string | null;
    isActive?: boolean;
  }) {
    return this.database.platformPaymentAccount.update({ where: { id }, data });
  }

  deletePlatformPaymentAccount(id: string) {
    return this.database.platformPaymentAccount.delete({ where: { id } });
  }

  async getCommissionPercent() {
    const settings = await this.database.platformSettings.findUnique({ where: { id: "global" } });
    return settings?.commissionPercent ?? null;
  }

  saveCommissionPercent(commissionPercent: Prisma.Decimal) {
    return this.database.platformSettings.upsert({
      where: { id: "global" },
      create: { id: "global", commissionPercent },
      update: { commissionPercent },
    });
  }

  async getTrainerBalance(trainerId: string) {
    const [earned, refunded, paid] = await Promise.all([
      this.database.payment.aggregate({
        where: { status: { in: ["VERIFIED", "REFUNDED"] }, platformPaymentAccountId: { not: null }, enrollment: { course: { trainerId } } },
        _sum: { trainerNetAmount: true },
      }),
      this.database.payment.aggregate({
        where: { status: "REFUNDED", platformPaymentAccountId: { not: null }, enrollment: { course: { trainerId } } },
        _sum: { trainerNetAmount: true },
      }),
      this.database.trainerPayout.aggregate({ where: { trainerId, status: { not: "CANCELLED" } }, _sum: { amount: true } }),
    ]);
    return new Prisma.Decimal(earned._sum.trainerNetAmount ?? 0)
      .minus(refunded._sum.trainerNetAmount ?? 0)
      .minus(paid._sum.amount ?? 0);
  }

  findPayoutAccount(trainerId: string, accountId: string) {
    return this.database.trainerPaymentAccount.findFirst({ where: { id: accountId, trainerId, isActive: true } });
  }

  findAdminUserIds() {
    return this.database.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true },
    });
  }

  async createTrainerPayout(data: {
    trainerId: string;
    payoutAccountId: string;
    amount: Prisma.Decimal;
    transferReference: string;
    note?: string;
    reviewedById: string;
  }) {
    return retrySerializableTransaction(() => this.database.$transaction(async (transaction) => {
      const [earned, refunded, paid, account] = await Promise.all([
        transaction.payment.aggregate({
          where: { status: { in: ["VERIFIED", "REFUNDED"] }, platformPaymentAccountId: { not: null }, enrollment: { course: { trainerId: data.trainerId } } },
          _sum: { trainerNetAmount: true },
        }),
        transaction.payment.aggregate({
          where: { status: "REFUNDED", platformPaymentAccountId: { not: null }, enrollment: { course: { trainerId: data.trainerId } } },
          _sum: { trainerNetAmount: true },
        }),
        transaction.trainerPayout.aggregate({ where: { trainerId: data.trainerId, status: { not: "CANCELLED" } }, _sum: { amount: true } }),
        transaction.trainerPaymentAccount.findFirst({ where: { id: data.payoutAccountId, trainerId: data.trainerId, isActive: true } }),
      ]);
      if (!account) {
        const error = new Error("Trainer payout account not found");
        Object.assign(error, { code: "PAYOUT_ACCOUNT_NOT_FOUND" });
        throw error;
      }

      const available = new Prisma.Decimal(earned._sum.trainerNetAmount ?? 0)
        .minus(refunded._sum.trainerNetAmount ?? 0)
        .minus(paid._sum.amount ?? 0);
      if (data.amount.greaterThan(available)) {
        const error = new Error("Payout exceeds the available trainer balance");
        Object.assign(error, { code: "PAYOUT_EXCEEDS_BALANCE" });
        throw error;
      }

      return transaction.trainerPayout.create({
        data: {
          trainerId: data.trainerId,
          payoutAccountId: data.payoutAccountId,
          payoutAccountLabel: account.label,
          payoutDestination: account.value,
          payoutMethod: account.method,
          amount: data.amount,
          status: "AWAITING_CONFIRMATION",
          transferReference: data.transferReference,
          note: data.note,
          reviewedById: data.reviewedById,
        },
        include: { trainer: { select: { id: true, name: true, email: true } }, payoutAccount: true, reviewedBy: { select: { id: true, name: true } } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  async confirmTrainerPayout(payoutId: string, trainerId: string, confirmationNote?: string) {
    const updated = await this.database.trainerPayout.updateMany({
      where: { id: payoutId, trainerId, status: "AWAITING_CONFIRMATION" },
      data: {
        status: "CONFIRMED",
        trainerConfirmedAt: new Date(),
        confirmationNote: confirmationNote || null,
      },
    });
    if (updated.count !== 1) return null;

    return this.database.trainerPayout.findUnique({
      where: { id: payoutId },
      include: { trainer: { select: { id: true, name: true, email: true } }, payoutAccount: true, reviewedBy: { select: { id: true, name: true } } },
    });
  }

  async disputeTrainerPayout(payoutId: string, trainerId: string, disputeNote: string) {
    const updated = await this.database.trainerPayout.updateMany({
      where: { id: payoutId, trainerId, status: "AWAITING_CONFIRMATION" },
      data: { status: "DISPUTED", disputedAt: new Date(), disputeNote },
    });
    if (updated.count !== 1) return null;

    return this.database.trainerPayout.findUnique({
      where: { id: payoutId },
      include: {
        trainer: { select: { id: true, name: true, email: true } },
        payoutAccount: true,
        reviewedBy: { select: { id: true, name: true } },
        resolvedBy: { select: { id: true, name: true } },
      },
    });
  }

  async resolveTrainerPayoutDispute(
    payoutId: string,
    adminId: string,
    resolution: "CONFIRMED" | "CANCELLED",
    resolutionNote: string,
  ) {
    const updated = await this.database.trainerPayout.updateMany({
      where: { id: payoutId, status: "DISPUTED" },
      data: {
        status: resolution,
        resolvedAt: new Date(),
        resolutionNote,
        resolvedById: adminId,
      },
    });
    if (updated.count !== 1) return null;

    return this.database.trainerPayout.findUnique({
      where: { id: payoutId },
      include: {
        trainer: { select: { id: true, name: true, email: true } },
        payoutAccount: true,
        reviewedBy: { select: { id: true, name: true } },
        resolvedBy: { select: { id: true, name: true } },
      },
    });
  }

  listTrainerPayouts(trainerId?: string) {
    return this.database.trainerPayout.findMany({
      where: trainerId ? { trainerId } : undefined,
      include: { trainer: { select: { id: true, name: true, email: true } }, payoutAccount: true, reviewedBy: { select: { id: true, name: true } }, resolvedBy: { select: { id: true, name: true } } },
      orderBy: { paidAt: "desc" },
      take: 200,
    });
  }

  findTrainerAccounts(trainerId: string) {
    return this.database.trainerPaymentAccount.findMany({ where: { trainerId }, orderBy: { method: "asc" } });
  }

  findTrainerAccountsForAdmin(trainerId: string) {
    return this.database.trainerPaymentAccount.findMany({
      where: { trainerId },
      include: { trainer: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  findActivePlatformPaymentAccount(accountId: string) {
    return this.database.platformPaymentAccount.findFirst({ where: { id: accountId, isActive: true } });
  }

  createTrainerAccount(trainerId: string, data: { method: "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH"; label: string; value: string; accountName?: string | null; isActive?: boolean }) {
    return this.database.trainerPaymentAccount.create({ data: { trainerId, ...data } });
  }

  deleteTrainerAccount(trainerId: string, id: string) {
    return this.database.trainerPaymentAccount.delete({ where: { id, trainerId } });
  }

  findPendingByEnrollment(enrollmentId: string) {
    return this.database.payment.findFirst({
      where: { enrollmentId, status: "PENDING" },
      select: { id: true },
    });
  }

  async create(data: {
    userId: string;
    proofTokenId: string;
    proofFingerprint: string;
    enrollmentId: string;
    paymentAccountId?: string;
    platformPaymentAccountId: string;
    platformAccountLabel: string;
    platformAccountValue: string;
    platformPaymentMethod: "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH";
    amount: Prisma.Decimal;
    commissionPercent: Prisma.Decimal;
    platformAmount: Prisma.Decimal;
    trainerNetAmount: Prisma.Decimal;
    method: "MANUAL_TRANSFER" | "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH";
    transactionRef: string;
    proofUrl?: string | null;
    proofPublicId?: string | null;
  }): Promise<PaymentWithRelations> {
    try {
      return await retrySerializableTransaction(() => this.database.$transaction(async (transaction) => {
        const enrollment = await transaction.enrollment.findUnique({
          where: { id: data.enrollmentId },
          select: { userId: true, status: true },
        });
        if (!enrollment || enrollment.userId !== data.userId) {
          throw new AppError(404, "Enrollment not found");
        }
        if (enrollment.status !== "PENDING_PAYMENT") {
          throw new AppError(409, "This enrollment is not waiting for payment");
        }

        const pendingPayment = await transaction.payment.findFirst({
          where: { enrollmentId: data.enrollmentId, status: "PENDING" },
          select: { id: true },
        });

        if (pendingPayment) {
          const error = new Error("This enrollment already has a pending payment");
          Object.assign(error, { code: "PENDING_PAYMENT_EXISTS" });
          throw error;
        }

        const usedProofToken = await transaction.payment.findUnique({
          where: { proofTokenId: data.proofTokenId },
          select: { id: true },
        });
        const usedProofFingerprint = await transaction.payment.findUnique({
          where: { proofFingerprint: data.proofFingerprint },
          select: { id: true },
        });
        if (usedProofToken || usedProofFingerprint) {
          throw new AppError(409, "This payment proof has already been used");
        }

        return transaction.payment.create({
          data: {
            enrollmentId: data.enrollmentId,
            proofTokenId: data.proofTokenId,
            proofFingerprint: data.proofFingerprint,
            paymentAccountId: data.paymentAccountId,
            platformPaymentAccountId: data.platformPaymentAccountId,
            platformAccountLabel: data.platformAccountLabel,
            platformAccountValue: data.platformAccountValue,
            platformPaymentMethod: data.platformPaymentMethod,
            amount: data.amount,
            commissionPercent: data.commissionPercent,
            platformAmount: data.platformAmount,
            trainerNetAmount: data.trainerNetAmount,
            method: data.method,
            transactionRef: data.transactionRef,
            proofUrl: data.proofUrl,
            proofPublicId: data.proofPublicId,
          },
          include: paymentInclude,
        });
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }));
    } catch (error) {
      if (
        isUniqueConstraintFor(error, "proofTokenId") ||
        isUniqueConstraintFor(error, "proofFingerprint")
      ) {
        throw new AppError(409, "This payment proof has already been used");
      }
      throw error;
    }
  }

  review(
    id: string,
    status: "VERIFIED" | "REJECTED",
    rejectionReason: string | null | undefined,
  ): Promise<PaymentWithRelations> {
    return this.database.$transaction(async (transaction) => {
      const payment = await transaction.payment.findUnique({
        where: { id },
        select: { enrollmentId: true, enrollment: { select: { userId: true } } },
      });
      if (!payment) throw new AppError(404, "Payment not found");

      const updated = await transaction.payment.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status,
          rejectionReason: status === "REJECTED" ? rejectionReason : null,
          reviewedAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new AppError(409, "This payment has already been reviewed");

      if (status === "VERIFIED") {
        await transaction.enrollment.update({
          where: { id: payment.enrollmentId },
          data: { status: "ACTIVE" },
        });
      }

      await transaction.notification.create({
        data: {
          userId: payment.enrollment.userId,
          type: status === "VERIFIED" ? NotificationType.PAYMENT_VERIFIED : NotificationType.PAYMENT_REJECTED,
          title: status === "VERIFIED" ? "Payment verified" : "Payment rejected",
          message:
            status === "VERIFIED"
              ? "Your payment was verified and your enrollment is now active."
              : `Your payment was rejected: ${rejectionReason}`,
        },
      });

      return transaction.payment.findUniqueOrThrow({ where: { id }, include: paymentInclude });
    });
  }

  refundVerifiedPayment(data: {
    paymentId: string;
    refundReference: string;
    reason: string;
    processedById: string;
  }) {
    return retrySerializableTransaction(() => this.database.$transaction(async (transaction) => {
      const payment = await transaction.payment.findUnique({
        where: { id: data.paymentId },
        include: { enrollment: { include: { user: true, course: { select: { trainerId: true } } } } },
      });
      if (!payment) throw new AppError(404, "Payment not found");
      if (payment.status !== "VERIFIED") throw new AppError(409, "Only a verified payment can be refunded");

      const updated = await transaction.payment.updateMany({
        where: { id: data.paymentId, status: "VERIFIED" },
        data: { status: "REFUNDED" },
      });
      if (updated.count !== 1) throw new AppError(409, "Payment changed while refund was being processed");

      const refund = await transaction.paymentRefund.create({
        data: {
          paymentId: payment.id,
          amount: payment.amount,
          refundReference: data.refundReference,
          reason: data.reason,
          processedById: data.processedById,
        },
        include: { processedBy: { select: { id: true, name: true } } },
      });

      await transaction.enrollment.update({
        where: { id: payment.enrollmentId },
        data: { status: "CANCELLED", completedAt: null },
      });

      const updatedPayment = await transaction.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: paymentInclude,
      });

      return {
        refund,
        payment: updatedPayment,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }
}

function isUniqueConstraintFor(error: unknown, field: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  return Array.isArray(target)
    ? target.includes(field)
    : typeof target === "string" && target.includes(field);
}
