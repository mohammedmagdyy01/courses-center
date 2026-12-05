import { apiFetch } from "@/lib/api";
import { CreatePaymentPayload, PaymentMethodOption, PaymentResponse, PaymentsResponse, PlatformPaymentAccount, TrainerPaymentAccount, TrainerPayout } from "@/types/payment";

export async function getPaymentMethods(enrollmentId: string) {
  const response = await apiFetch<{ methods: PaymentMethodOption[] }>(`/payments/methods?enrollmentId=${encodeURIComponent(enrollmentId)}`);
  return response.methods;
}

export async function uploadPaymentProof(file: File) {
  const formData = new FormData();
  formData.append("proof", file);
  const response = await apiFetch<{ proofUrl: string; proofToken: string }>("/payments/proof", {
    method: "POST",
    body: formData,
  });
  return response;
}

export async function getTrainerPaymentAccounts() {
  const response = await apiFetch<{ accounts: TrainerPaymentAccount[] }>("/payments/trainer/accounts");
  return response.accounts;
}

export async function getAdminTrainerPaymentAccounts(trainerId: string) {
  const { accounts } = await apiFetch<{ accounts: (TrainerPaymentAccount & { trainer: { id: string; name: string; email: string } })[] }>(`/payments/trainer/${trainerId}/accounts`);
  return accounts;
}

export async function getTrainerBalance(trainerId?: string) {
  const query = trainerId ? `?trainerId=${encodeURIComponent(trainerId)}` : "";
  return apiFetch<{ trainerId: string; availableBalance: number }>(`/payments/trainer/balance${query}`);
}

export async function getTrainerPayouts() {
  const { payouts } = await apiFetch<{ payouts: TrainerPayout[] }>("/payments/trainer/payouts");
  return payouts;
}

export async function getPlatformPaymentAccounts() {
  const { accounts } = await apiFetch<{ accounts: PlatformPaymentAccount[] }>("/payments/platform/accounts");
  return accounts;
}

export async function createPlatformPaymentAccount(payload: Omit<PlatformPaymentAccount, "id">) {
  const { account } = await apiFetch<{ account: PlatformPaymentAccount }>("/payments/platform/accounts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return account;
}

export async function updatePlatformPaymentAccount(id: string, payload: Partial<Omit<PlatformPaymentAccount, "id">>) {
  const { account } = await apiFetch<{ account: PlatformPaymentAccount }>(`/payments/platform/accounts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return account;
}

export async function deletePlatformPaymentAccount(id: string) {
  await apiFetch(`/payments/platform/accounts/${id}`, { method: "DELETE" });
}

export async function getPlatformCommission() {
  return apiFetch<{ commissionPercent: number | null }>("/payments/platform/commission");
}

export async function setPlatformCommission(commissionPercent: number) {
  return apiFetch<{ commissionPercent: number }>("/payments/platform/commission", {
    method: "PUT",
    body: JSON.stringify({ commissionPercent }),
  });
}

export async function recordTrainerPayout(payload: {
  trainerId: string;
  payoutAccountId: string;
  amount: number;
  transferReference: string;
  note?: string;
}) {
  const { payout } = await apiFetch<{ payout: TrainerPayout }>("/payments/trainer/payouts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return payout;
}

export async function confirmTrainerPayout(
  payoutId: string,
  payload: { confirmed: true; confirmationNote?: string },
) {
  const { payout } = await apiFetch<{ payout: TrainerPayout }>(`/payments/trainer/payouts/${payoutId}/confirm`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return payout;
}

export async function disputeTrainerPayout(payoutId: string, disputeNote: string) {
  const { payout } = await apiFetch<{ payout: TrainerPayout }>(`/payments/trainer/payouts/${payoutId}/dispute`, {
    method: "PATCH",
    body: JSON.stringify({ disputeNote }),
  });
  return payout;
}

export async function resolveTrainerPayoutDispute(
  payoutId: string,
  payload: { resolution: "CONFIRMED" | "CANCELLED"; resolutionNote: string },
) {
  const { payout } = await apiFetch<{ payout: TrainerPayout }>(`/payments/trainer/payouts/${payoutId}/resolve`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return payout;
}

export async function saveTrainerPaymentAccount(payload: {
  method: Exclude<TrainerPaymentAccount["method"], "MANUAL_TRANSFER">;
  label: string;
  value: string;
  accountName?: string;
  isActive?: boolean;
}) {
  const response = await apiFetch<{ account: TrainerPaymentAccount }>("/payments/trainer/accounts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.account;
}

export async function deleteTrainerPaymentAccount(id: string) {
  await apiFetch(`/payments/trainer/accounts/${id}`, { method: "DELETE" });
}

export async function getPayments() {
  const response = await apiFetch<PaymentsResponse>("/payments");
  return response.payments;
}

export async function createPayment(payload: CreatePaymentPayload) {
  const response = await apiFetch<PaymentResponse>("/payments", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return response.payment;
}
