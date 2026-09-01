export type PaymentEnrollment = {
  id: string;
  user: { id: string; name: string; email: string };
  course: { id: string; title: string; price: number | string; trainerId: string };
};

export type Payment = {
  id: string;
  enrollmentId: string;
  amount: number | string;
  method: "MANUAL_TRANSFER";
  status: "PENDING" | "VERIFIED" | "REJECTED";
  transactionRef: string;
  proofUrl: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  enrollment: PaymentEnrollment;
};

export type PaymentsResponse = {
  payments: Payment[];
};

export type PaymentResponse = {
  payment: Payment;
};

export type CreatePaymentPayload = {
  enrollmentId: string;
  transactionRef: string;
  proofUrl?: string | null;
};
