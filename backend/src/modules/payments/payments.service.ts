import { Prisma, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { PaymentsRepository, PaymentWithRelations } from "./payments.repository.js";
import { CreatePaymentInput, ReviewPaymentInput } from "./payments.schemas.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export type PaymentActor = { sub: string; role: UserRole };

export class PaymentsService {
  constructor(
    private readonly repository: PaymentsRepository,
    private readonly notifications: NotificationsService,
  ) {}

  list(actor: PaymentActor) {
    const where: Prisma.PaymentWhereInput =
      actor.role === UserRole.ADMIN
        ? {}
        : actor.role === UserRole.TRAINER
          ? { enrollment: { course: { trainerId: actor.sub } } }
          : { enrollment: { userId: actor.sub } };

    return this.repository.findMany(where);
  }

  async getById(id: string, actor: PaymentActor) {
    const payment = await this.repository.findById(id);

    if (!payment || !this.canView(payment, actor)) {
      throw new AppError(404, "Payment not found");
    }

    return payment;
  }

  async create(actor: PaymentActor, input: CreatePaymentInput) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can submit payments");
    }

    const enrollment = await this.repository.findEnrollmentById(input.enrollmentId);
    if (!enrollment || enrollment.user.id !== actor.sub) {
      throw new AppError(404, "Enrollment not found");
    }

    if (enrollment.status !== "PENDING_PAYMENT") {
      throw new AppError(409, "This enrollment is not waiting for payment");
    }

    if (await this.repository.findPendingByEnrollment(input.enrollmentId)) {
      throw new AppError(409, "This enrollment already has a pending payment");
    }

    return this.repository.create({
      enrollmentId: input.enrollmentId,
      amount: new Prisma.Decimal(enrollment.course.price),
      transactionRef: input.transactionRef,
      proofUrl: input.proofUrl,
    });
  }

  async review(id: string, actor: PaymentActor, input: ReviewPaymentInput) {
    if (actor.role !== UserRole.ADMIN) {
      throw new AppError(403, "Only admins can review payments");
    }

    const payment = await this.getById(id, actor);

    if (payment.status !== "PENDING") {
      throw new AppError(409, "This payment has already been reviewed");
    }

    if (input.status === "REJECTED" && !input.rejectionReason) {
      throw new AppError(400, "Rejection reason is required");
    }

    const reviewedPayment = await this.repository.review(id, input.status, input.rejectionReason);
    await this.notifications.create({
      userId: reviewedPayment.enrollment.user.id,
      type: input.status === "VERIFIED" ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED",
      title: input.status === "VERIFIED" ? "Payment verified" : "Payment rejected",
      message:
        input.status === "VERIFIED"
          ? "Your payment was verified and your enrollment is now active."
          : `Your payment was rejected: ${input.rejectionReason}`,
    });
    return reviewedPayment;
  }

  private canView(payment: PaymentWithRelations, actor: PaymentActor) {
    return (
      actor.role === UserRole.ADMIN ||
      payment.enrollment.user.id === actor.sub ||
      (actor.role === UserRole.TRAINER && payment.enrollment.course.trainerId === actor.sub)
    );
  }
}
