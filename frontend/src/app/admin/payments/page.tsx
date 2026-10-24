"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCurrency, getAdminPayments, refundAdminPayment, reviewAdminPayment } from "@/services/admin";
import { Payment } from "@/types/payment";
import { PaginationControls } from "@/components/pagination-controls";

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reasonByPayment, setReasonByPayment] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function load() {
      try {
        const data = await getAdminPayments({ page, search });
        setPayments(data.payments);
        setTotalPages(data.pagination.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load payments");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [page, search]);

  async function handleReview(payment: Payment, status: "VERIFIED" | "REJECTED") {
    if (status === "REJECTED" && !reasonByPayment[payment.id]?.trim()) {
      setError("Rejection reason is required");
      return;
    }

    if (status === "VERIFIED" && !window.confirm("Confirm that this transfer is visible in a platform account statement before approving access.")) return;

    try {
      setReviewingId(payment.id);
      const updated = await reviewAdminPayment(payment.id, {
        status,
        rejectionReason: status === "REJECTED" ? reasonByPayment[payment.id] : undefined,
      });

      setPayments((current) => current.map((item) => (item.id === payment.id ? updated : item)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review payment");
    } finally {
      setReviewingId(null);
    }
  }

  async function handleRefund(payment: Payment) {
    if (payment.status !== "VERIFIED") return;
    if (!window.confirm("Confirm the full refund has already been sent to the student. This will cancel course access and reverse the trainer's net earnings.")) return;

    const refundReference = window.prompt("Enter the refund bank/payment reference")?.trim();
    if (!refundReference) return;
    const reason = window.prompt("Enter the reason for the full refund")?.trim();
    if (!reason || reason.length < 10) {
      setError("Refund reason must be at least 10 characters");
      return;
    }

    try {
      setRefundingId(payment.id);
      const result = await refundAdminPayment(payment.id, { refundReference, reason, refundSent: true });
      setPayments((current) => current.map((item) => item.id === payment.id ? result.payment : item));
      setError(null);
    } catch (refundError) {
      setError(refundError instanceof Error ? refundError.message : "Failed to record refund");
    } finally {
      setRefundingId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-4">
            <div className="h-12 w-44 rounded bg-slate-200"></div>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-28 rounded-lg bg-slate-200"></div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <Link href="/admin/dashboard" className="text-sm text-amber-600 hover:text-amber-700">← Back to dashboard</Link>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Admin Payment Review</h1>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by student, course, or reference..." className="mt-4 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-amber-500" />
        </div>
        <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />

        {error && <div className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="space-y-4">
          {payments.map((payment) => (
            <div key={payment.id} className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {payment.enrollment?.course?.title || "Course"}
                    </h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      payment.status === "PENDING"
                        ? "bg-amber-100 text-amber-700"
                        : payment.status === "VERIFIED"
                          ? "bg-green-100 text-green-700"
                          : payment.status === "REFUNDED"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-red-100 text-red-700"
                    }`}>
                      {payment.status}
                    </span>
                  </div>

                  <div className="grid gap-3 text-sm text-slate-600 md:grid-cols-3">
                    <p><strong>Student:</strong> {payment.enrollment?.user?.name || "Unknown"}</p>
                    <p><strong>Amount:</strong> {formatCurrency(payment.amount)}</p>
                    <p><strong>Ref:</strong> {payment.transactionRef}</p>
                    <p><strong>Platform share:</strong> {formatCurrency(payment.platformAmount ?? 0)} ({payment.commissionPercent ?? 0}%)</p>
                    <p><strong>Trainer net:</strong> {formatCurrency(payment.trainerNetAmount ?? 0)}</p>
                    <p><strong>Collection account:</strong> {payment.platformAccountLabel ?? payment.platformPaymentAccount?.label ?? "Legacy payment"}</p>
                    {payment.platformAccountValue && <p><strong>Paid to:</strong> {payment.platformAccountValue}</p>}
                  </div>

                  {payment.proofUrl && (
                    <a href={payment.proofUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-cyan-600 hover:text-cyan-700">
                      View proof
                    </a>
                  )}
                  {payment.refund && (
                    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                      Refunded {formatCurrency(payment.refund.amount)} · Reference {payment.refund.refundReference}<br />
                      {payment.refund.reason}
                    </div>
                  )}
                </div>

                {payment.status === "PENDING" && (
                  <div className="w-full max-w-md space-y-3">
                    <textarea
                      value={reasonByPayment[payment.id] ?? ""}
                      onChange={(event) =>
                        setReasonByPayment((current) => ({
                          ...current,
                          [payment.id]: event.target.value,
                        }))
                      }
                      rows={3}
                      placeholder="Rejection reason if rejecting"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleReview(payment, "VERIFIED")}
                        disabled={reviewingId === payment.id}
                        className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {reviewingId === payment.id ? "Processing..." : "Approve"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(payment, "REJECTED")}
                        disabled={reviewingId === payment.id}
                        className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {reviewingId === payment.id ? "Processing..." : "Reject"}
                      </button>
                    </div>
                  </div>
                )}
                {payment.status === "VERIFIED" && (
                  <button type="button" onClick={() => void handleRefund(payment)} disabled={refundingId === payment.id} className="rounded-md border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 disabled:opacity-50">
                    {refundingId === payment.id ? "Recording refund..." : "Record full refund"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
