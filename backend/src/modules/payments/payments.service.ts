import { PaymentMethod, Prisma, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { PaymentsRepository, PaymentWithRelations } from "./payments.repository.js";
import type { CreatePaymentDto } from "./dto/create-payment.dto.js";
import type { PaymentAccountDto } from "./dto/payment-account.dto.js";
import type { PlatformCommissionDto } from "./dto/platform-commission.dto.js";
import type { PlatformPaymentAccountDto, UpdatePlatformPaymentAccountDto } from "./dto/platform-payment-account.dto.js";
import type { ReviewPaymentDto } from "./dto/review-payment.dto.js";
import type { ConfirmTrainerPayoutDto } from "./dto/confirm-trainer-payout.dto.js";
import type { DisputeTrainerPayoutDto } from "./dto/dispute-trainer-payout.dto.js";
import type { TrainerPayoutDto } from "./dto/trainer-payout.dto.js";
import type { ResolveTrainerPayoutDisputeDto } from "./dto/resolve-trainer-payout-dispute.dto.js";
import type { RefundPaymentDto } from "./dto/refund-payment.dto.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
import { calculatePaymentSplit } from "./payment-split.js";
import {
  createPaymentProofToken,
  fingerprintPaymentProof,
  readPaymentProofToken,
} from "./payment-proof.js";
import type { UploadedFile } from "../../utils/uploaded-file.js";

export type PaymentActor = { sub: string; role: UserRole };

export const paymentMethods = [
  "BANK_TRANSFER",
  "INSTAPAY",
  "VODAFONE_CASH",
] as const;

export class PaymentsService {
  constructor(
    private readonly repository: PaymentsRepository,
    private readonly notifications: NotificationsService,
    private readonly videoStorage: VideoStorageService,
  ) {}

  async list(actor: PaymentActor, page: number, pageSize: number, search: string) {
    const where: Prisma.PaymentWhereInput =
      actor.role === UserRole.ADMIN
        ? {}
        : actor.role === UserRole.TRAINER
          ? { enrollment: { course: { trainerId: actor.sub } } }
          : { enrollment: { userId: actor.sub } };

    const result = await this.repository.findMany(where, page, pageSize, search);
    return {
      ...result,
      payments: result.payments.map((payment) => {
        const safePayment = this.withoutProofFingerprint(payment);
        return actor.role === UserRole.ADMIN
          ? this.withSignedProofUrl(safePayment)
          : { ...safePayment, proofUrl: null, proofPublicId: null };
      }),
    };
  }

  async getPaymentMethods(enrollmentId: string | undefined, actor: PaymentActor) {
    if (!enrollmentId) return [];

    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can view payment methods");
    }

    const enrollment = await this.repository.findEnrollmentById(enrollmentId);
    if (!enrollment || enrollment.user.id !== actor.sub) {
      throw new AppError(404, "Enrollment not found");
    }

    const commissionPercent = await this.repository.getCommissionPercent();
    if (!commissionPercent) {
      throw new AppError(503, "Platform commission must be configured before accepting payments");
    }

    const accounts = await this.repository.findPlatformPaymentAccounts();
    return accounts.map((account) => ({
      id: account.id,
      accountId: account.id,
      method: account.method,
      label: account.label,
      instructions: {
        value: account.value,
        accountName: account.accountName ?? "",
        ...(account.instructions ? { note: account.instructions } : {}),
      },
    }));
  }

  listPlatformPaymentAccounts() {
    return this.repository.listPlatformPaymentAccounts();
  }

  createPlatformPaymentAccount(input: PlatformPaymentAccountDto) {
    return this.repository.createPlatformPaymentAccount(input);
  }

  updatePlatformPaymentAccount(id: string, input: UpdatePlatformPaymentAccountDto) {
    return this.repository.updatePlatformPaymentAccount(id, input);
  }

  deletePlatformPaymentAccount(id: string) {
    return this.repository.deletePlatformPaymentAccount(id);
  }

  async getPlatformCommission() {
    const commissionPercent = await this.repository.getCommissionPercent();
    return { commissionPercent: commissionPercent?.toNumber() ?? null };
  }

  async setPlatformCommission(input: PlatformCommissionDto) {
    return this.repository.saveCommissionPercent(new Prisma.Decimal(input.commissionPercent));
  }

  async getTrainerBalance(trainerId: string) {
    const balance = await this.repository.getTrainerBalance(trainerId);
    return { trainerId, availableBalance: balance.toNumber() };
  }

  async listTrainerPayouts(actor: PaymentActor) {
    const payouts = await this.repository.listTrainerPayouts(actor.role === UserRole.ADMIN ? undefined : actor.sub);
    return payouts.map((payout) => ({ ...payout, amount: payout.amount.toNumber() }));
  }

  async createTrainerPayout(input: TrainerPayoutDto, reviewerId: string) {
    try {
      const payout = await this.repository.createTrainerPayout({
        ...input,
        amount: new Prisma.Decimal(input.amount),
        reviewedById: reviewerId,
      });
      console.info(JSON.stringify({
        level: "info",
        event: "trainer_payout_recorded",
        payoutId: payout.id,
        trainerId: payout.trainerId,
        reviewerId,
        amount: payout.amount.toString(),
        transferReference: payout.transferReference,
      }));
      await this.notifyWithoutFailing([{
        userId: payout.trainerId,
        type: "TRAINER_PAYOUT_SENT",
        title: "Trainer payout sent",
        message: `A transfer of EGP ${payout.amount.toFixed(2)} was recorded with reference ${payout.transferReference}. Confirm receipt from your payment page or dispute it if it did not arrive.`,
      }]);
      return payout;
    } catch (error) {
      if (hasErrorCode(error, "PAYOUT_ACCOUNT_NOT_FOUND")) throw new AppError(404, "Active trainer payout account not found");
      if (hasErrorCode(error, "PAYOUT_EXCEEDS_BALANCE")) throw new AppError(409, "Payout exceeds the trainer's available balance");
      if (isTransactionReferenceConflict(error)) throw new AppError(409, "This payout reference was already used");
      throw error;
    }
  }

  async confirmTrainerPayout(payoutId: string, actor: PaymentActor, input: ConfirmTrainerPayoutDto) {
    if (actor.role !== UserRole.TRAINER) throw new AppError(403, "Only the trainer can confirm receipt of a payout");

    const payout = await this.repository.confirmTrainerPayout(payoutId, actor.sub, input.confirmationNote);
    if (!payout) throw new AppError(404, "Pending payout not found for this trainer");

    console.info(JSON.stringify({
      level: "info",
      event: "trainer_payout_receipt_confirmed",
      payoutId,
      trainerId: actor.sub,
      confirmedAt: payout.trainerConfirmedAt?.toISOString(),
    }));

    return payout;
  }

  async disputeTrainerPayout(payoutId: string, actor: PaymentActor, input: DisputeTrainerPayoutDto) {
    if (actor.role !== UserRole.TRAINER) throw new AppError(403, "Only the trainer can dispute receipt of a payout");

    const payout = await this.repository.disputeTrainerPayout(payoutId, actor.sub, input.disputeNote);
    if (!payout) throw new AppError(404, "Awaiting payout not found for this trainer");

    console.warn(JSON.stringify({
      level: "warn",
      event: "trainer_payout_disputed",
      payoutId,
      trainerId: actor.sub,
      disputedAt: payout.disputedAt?.toISOString(),
    }));

    const admins = await this.repository.findAdminUserIds();
    await this.notifyWithoutFailing(admins.map(({ id }) => ({
      userId: id,
      type: "TRAINER_PAYOUT_DISPUTED" as const,
      title: "Trainer payout disputed",
      message: `${payout.trainer.name} reported that payout ${payout.transferReference} was not received. Review the dispute in platform finance.`,
    })));

    return payout;
  }

  async resolveTrainerPayoutDispute(payoutId: string, actor: PaymentActor, input: ResolveTrainerPayoutDisputeDto) {
    if (actor.role !== UserRole.ADMIN) throw new AppError(403, "Only admins can resolve payout disputes");

    const payout = await this.repository.resolveTrainerPayoutDispute(
      payoutId,
      actor.sub,
      input.resolution,
      input.resolutionNote,
    );
    if (!payout) throw new AppError(409, "This payout is not awaiting dispute resolution");

    console.info(JSON.stringify({
      level: "info",
      event: "trainer_payout_dispute_resolved",
      payoutId,
      adminId: actor.sub,
      resolution: input.resolution,
      resolvedAt: payout.resolvedAt?.toISOString(),
    }));

    await this.notifyWithoutFailing([{
      userId: payout.trainerId,
      type: "TRAINER_PAYOUT_DISPUTE_RESOLVED",
      title: "Payout dispute resolved",
      message: `Payout ${payout.transferReference}: ${input.resolutionNote}`,
    }]);

    return payout;
  }

  private async notifyWithoutFailing(notifications: Array<{
    userId: string;
    type:
      | "TRAINER_PAYOUT_SENT"
      | "TRAINER_PAYOUT_DISPUTED"
      | "TRAINER_PAYOUT_DISPUTE_RESOLVED"
      | "PAYMENT_REFUNDED"
      | "TRAINER_EARNINGS_ADJUSTED";
    title: string;
    message: string;
  }>) {
    const results = await Promise.allSettled(notifications.map((notification) => this.notifications.create(notification)));
    for (const result of results) {
      if (result.status === "rejected") {
        console.error(JSON.stringify({ level: "error", event: "payout_dispute_notification_failed", error: String(result.reason) }));
      }
    }
  }

  getTrainerAccounts(trainerId: string) {
    return this.repository.findTrainerAccounts(trainerId);
  }

  getTrainerAccountsForAdmin(trainerId: string) {
    return this.repository.findTrainerAccountsForAdmin(trainerId);
  }

  saveTrainerAccount(trainerId: string, input: PaymentAccountDto) {
    return this.repository.createTrainerAccount(trainerId, input);
  }

  deleteTrainerAccount(trainerId: string, id: string) {
    return this.repository.deleteTrainerAccount(trainerId, id);
  }

  async uploadProof(actor: PaymentActor, file: UploadedFile) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can upload payment proofs");
    }
    if (!file.mimetype.startsWith("image/")) {
      throw new AppError(400, "Only image files are supported for payment proofs");
    }
    const proofFingerprint = fingerprintPaymentProof(file.buffer);
    const uploadedProof = await this.videoStorage.uploadPaymentProof(file);
    return {
      proofUrl: uploadedProof.proofUrl,
      proofToken: createPaymentProofToken(
        actor.sub,
        uploadedProof.proofUrl,
        proofFingerprint,
        uploadedProof.proofId,
      ),
    };
  }

  async getById(id: string, actor: PaymentActor) {
    const payment = await this.repository.findById(id);

    if (!payment || !this.canView(payment, actor)) {
      throw new AppError(404, "Payment not found");
    }

    const safePayment = this.withoutProofFingerprint(payment);
    return actor.role === UserRole.ADMIN
      ? this.withSignedProofUrl(safePayment)
      : { ...safePayment, proofUrl: null, proofPublicId: null };
  }

  async create(actor: PaymentActor, input: CreatePaymentDto) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can submit payments");
    }

    const proof = readPaymentProofToken(actor.sub, input.proofToken);
    const enrollment = await this.repository.findEnrollmentById(input.enrollmentId);
    if (!enrollment || enrollment.user.id !== actor.sub) {
      throw new AppError(404, "Enrollment not found");
    }

    if (enrollment.status !== "PENDING_PAYMENT") {
      throw new AppError(409, "This enrollment is not waiting for payment");
    }

    const paymentAccount = await this.repository.findActivePlatformPaymentAccount(input.platformPaymentAccountId);
    if (!paymentAccount || !isPlatformPaymentMethod(paymentAccount.method) || paymentAccount.method !== input.method) {
      throw new AppError(400, "The selected platform payment account is not available");
    }
    const commissionPercent = await this.repository.getCommissionPercent();
    if (!commissionPercent) throw new AppError(503, "Platform commission must be configured before accepting payments");
    const amount = new Prisma.Decimal(enrollment.course.price);
    const { platformAmount, trainerNetAmount } = calculatePaymentSplit(amount, commissionPercent);

    try {
      const payment = await this.repository.create({
        userId: actor.sub,
        proofTokenId: proof.tokenId,
        proofFingerprint: proof.proofFingerprint,
        enrollmentId: input.enrollmentId,
        platformPaymentAccountId: paymentAccount.id,
        platformAccountLabel: paymentAccount.label,
        platformAccountValue: paymentAccount.value,
        platformPaymentMethod: paymentAccount.method,
        amount,
        commissionPercent,
        platformAmount,
        trainerNetAmount,
        method: input.method,
        transactionRef: input.transactionRef,
        proofUrl: proof.proofUrl,
        proofPublicId: proof.proofPublicId,
      });
      return this.withSignedProofUrl(payment);
    } catch (error) {
      if (isPaymentConflict(error)) {
        throw new AppError(409, "This enrollment already has a pending payment");
      }
      if (isTransactionReferenceConflict(error)) {
        throw new AppError(409, "This transaction reference was already used");
      }
      throw error;
    }
  }

  async review(id: string, actor: PaymentActor, input: ReviewPaymentDto) {
    const payment = await this.getById(id, actor);

    if (actor.role !== UserRole.ADMIN) throw new AppError(403, "Only admins can verify platform transfers");

    if (payment.enrollment.user.id === actor.sub) {
      throw new AppError(403, "Admins cannot review their own payments");
    }

    if (payment.status !== "PENDING") {
      throw new AppError(409, "This payment has already been reviewed");
    }

    if (input.status === "REJECTED" && !input.rejectionReason) {
      throw new AppError(400, "Rejection reason is required");
    }

    const reviewedPayment = await this.repository.review(id, input.status, input.rejectionReason);
    return this.withSignedProofUrl(reviewedPayment);
  }

  async refundVerifiedPayment(id: string, actor: PaymentActor, input: RefundPaymentDto) {
    if (actor.role !== UserRole.ADMIN) throw new AppError(403, "Only admins can process refunds");

    let result;
    try {
      result = await this.repository.refundVerifiedPayment({
        paymentId: id,
        refundReference: input.refundReference,
        reason: input.reason,
        processedById: actor.sub,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "This refund reference has already been used");
      }
      throw error;
    }

    const refund = result.refund;
    const user = result.payment.enrollment.user;
    const trainerId = result.payment.enrollment.course.trainerId;
    const notifications = [
      {
        userId: user.id,
        type: "PAYMENT_REFUNDED" as const,
        title: "Course payment refunded",
        message: `Your full payment of EGP ${refund.amount.toFixed(2)} was refunded. Course access has been cancelled. Reference: ${refund.refundReference}.`,
      },
      {
        userId: trainerId,
        type: "TRAINER_EARNINGS_ADJUSTED" as const,
        title: "Trainer earnings adjusted",
        message: `A full student refund adjusted your course earnings by EGP ${result.payment.trainerNetAmount.toFixed(2)}. The amount is reflected in your trainer balance.`,
      },
    ];
    await this.notifyWithoutFailing(notifications);

    console.info(JSON.stringify({
      level: "info",
      event: "verified_payment_refunded",
      paymentId: id,
      refundId: refund.id,
      refundReference: refund.refundReference,
      amount: refund.amount.toString(),
      platformImpact: result.payment.platformAmount.toString(),
      trainerImpact: result.payment.trainerNetAmount.toString(),
      processedById: actor.sub,
    }));

    return result;
  }

  private canView(payment: PaymentWithRelations, actor: PaymentActor) {
    return (
      actor.role === UserRole.ADMIN ||
      payment.enrollment.user.id === actor.sub ||
      (actor.role === UserRole.TRAINER && payment.enrollment.course.trainerId === actor.sub)
    );
  }

  private withoutProofFingerprint<T extends { proofFingerprint?: string | null }>(
    payment: T,
  ): Omit<T, "proofFingerprint"> {
    const publicPayment = { ...payment };
    delete publicPayment.proofFingerprint;
    return publicPayment;
  }

  private withSignedProofUrl<T extends {
    proofUrl: string | null;
    proofPublicId?: string | null;
    proofFingerprint?: string | null;
  }>(payment: T) {
    const safePayment = this.withoutProofFingerprint(payment);
    return {
      ...safePayment,
      proofUrl: safePayment.proofPublicId
        ? this.videoStorage.getSignedUrl(safePayment.proofPublicId, "image")
        : safePayment.proofUrl,
    };
  }
}

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

function isPlatformPaymentMethod(method: PaymentMethod): method is Exclude<PaymentMethod, "MANUAL_TRANSFER"> {
  return method === "BANK_TRANSFER" || method === "INSTAPAY" || method === "VODAFONE_CASH";
}


function isPaymentConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null &&
    "code" in error && error.code === "PENDING_PAYMENT_EXISTS";
}

function isTransactionReferenceConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null &&
    "code" in error && error.code === "P2002";
}
