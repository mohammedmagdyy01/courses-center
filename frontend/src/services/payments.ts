import { apiFetch } from "@/lib/api";
import { CreatePaymentPayload, PaymentResponse, PaymentsResponse } from "@/types/payment";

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
