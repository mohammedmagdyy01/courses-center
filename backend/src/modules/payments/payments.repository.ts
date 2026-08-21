import { Prisma, PrismaClient } from "@prisma/client";

const paymentInclude = {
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

  findMany(where: Prisma.PaymentWhereInput): Promise<PaymentWithRelations[]> {
    return this.database.payment.findMany({
      where,
      include: paymentInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  findById(id: string): Promise<PaymentWithRelations | null> {
    return this.database.payment.findUnique({ where: { id }, include: paymentInclude });
  }

  findEnrollmentById(id: string) {
    return this.database.enrollment.findUnique({
      where: { id },
      include: {
        user: { select: { id: true } },
        course: { select: { price: true } },
      },
    });
  }

  findPendingByEnrollment(enrollmentId: string) {
    return this.database.payment.findFirst({
      where: { enrollmentId, status: "PENDING" },
      select: { id: true },
    });
  }

  create(data: {
    enrollmentId: string;
    amount: Prisma.Decimal;
    transactionRef: string;
    proofUrl?: string | null;
  }): Promise<PaymentWithRelations> {
    return this.database.payment.create({
      data: {
        enrollmentId: data.enrollmentId,
        amount: data.amount,
        transactionRef: data.transactionRef,
        proofUrl: data.proofUrl,
      },
      include: paymentInclude,
    });
  }

  review(
    id: string,
    status: "VERIFIED" | "REJECTED",
    rejectionReason: string | null | undefined,
  ): Promise<PaymentWithRelations> {
    return this.database.$transaction(async (transaction) => {
      const payment = await transaction.payment.update({
        where: { id },
        data: {
          status,
          rejectionReason: status === "REJECTED" ? rejectionReason : null,
          reviewedAt: new Date(),
        },
      });

      if (status === "VERIFIED") {
        await transaction.enrollment.update({
          where: { id: payment.enrollmentId },
          data: { status: "ACTIVE" },
        });
      }

      return transaction.payment.findUniqueOrThrow({ where: { id }, include: paymentInclude });
    });
  }
}
