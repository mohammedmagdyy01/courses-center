export type PaymentEnrollment = {
  id: string;
  user: { id: string; name: string; email: string };
  course: { id: string; title: string; price: number | string; trainerId: string };
};

export type Payment = {
  id: string;
  enrollmentId: string;
  paymentAccountId?: string;
  platformPaymentAccountId?: string | null;
  platformAccountLabel?: string | null;
  platformAccountValue?: string | null;
  platformPaymentMethod?: PaymentMethod | null;
  platformPaymentAccount?: PlatformPaymentAccount | null;
  amount: number | string;
  commissionPercent?: number | string;
  platformAmount?: number | string;
  trainerNetAmount?: number | string;
  method: "MANUAL_TRANSFER";
  status: "PENDING" | "VERIFIED" | "REJECTED" | "REFUNDED";
  transactionRef: string;
  proofUrl: string | null;
  proofPublicId?: string | null;
  rejectionReason: string | null;
  refund?: PaymentRefund | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  enrollment: PaymentEnrollment;
};

export type PaymentRefund = {
  id: string;
  paymentId: string;
  amount: number | string;
  refundReference: string;
  reason: string;
  refundedAt: string;
  processedById: string;
  processedBy?: { id: string; name: string };
};

export type PaymentsResponse = {
  payments: Payment[];
};

export type PaymentResponse = {
  payment: Payment;
};

export type CreatePaymentPayload = {
  enrollmentId: string;
  platformPaymentAccountId: string;
  method: PaymentMethod;
  transactionRef: string;
  proofUrl?: string | null;
  proofPublicId?: string | null;
};

export type PaymentMethod = "BANK_TRANSFER" | "INSTAPAY" | "VODAFONE_CASH" | "MANUAL_TRANSFER";

export type PaymentMethodOption = {
  id: string;
  method: PaymentMethod;
  label: string;
  instructions: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    handle?: string;
    number?: string;
  };
};

export type TrainerPaymentAccount = {
  id: string;
  trainerId: string;
  method: Exclude<PaymentMethod, "MANUAL_TRANSFER">;
  label: string;
  value: string;
  accountName: string | null;
  isActive: boolean;
};

export type PlatformPaymentAccount = {
  id: string;
  method: Exclude<PaymentMethod, "MANUAL_TRANSFER">;
  label: string;
  value: string;
  accountName: string | null;
  instructions: string | null;
  isActive: boolean;
};

export type TrainerPayout = {
  id: string;
  trainerId: string;
  amount: number | string;
  payoutAccountLabel: string;
  payoutDestination: string;
  payoutMethod: PaymentMethod;
  status: "AWAITING_CONFIRMATION" | "CONFIRMED" | "DISPUTED" | "CANCELLED";
  trainerConfirmedAt: string | null;
  confirmationNote: string | null;
  disputedAt?: string | null;
  disputeNote?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
  resolvedById?: string | null;
  transferReference: string;
  note: string | null;
  paidAt: string;
  trainer: { id: string; name: string; email: string };
  payoutAccount: TrainerPaymentAccount | null;
  reviewedBy: { id: string; name: string } | null;
  resolvedBy?: { id: string; name: string } | null;
};
