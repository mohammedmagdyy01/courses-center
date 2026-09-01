"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getTrainerPayments,
  reviewPayment,
  getPaymentStatusLabel,
  getPaymentStatusColor,
  formatPrice,
} from "@/services/trainer";
import { TrainerPayment } from "@/types/trainer";

const colorClasses: {
  [key: string]: { badge: string; text: string };
} = {
  slate: {
    badge: "bg-slate-100 text-slate-800",
    text: "text-slate-600",
  },
  amber: {
    badge: "bg-amber-100 text-amber-800",
    text: "text-amber-600",
  },
  green: {
    badge: "bg-green-100 text-green-800",
    text: "text-green-600",
  },
  red: {
    badge: "bg-red-100 text-red-800",
    text: "text-red-600",
  },
};

export default function TrainerPayments() {
  const [payments, setPayments] = useState<TrainerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    async function loadPayments() {
      try {
        const data = await getTrainerPayments();
        setPayments(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load payments");
      } finally {
        setLoading(false);
      }
    }

    loadPayments();
  }, []);

  async function handleReview(paymentId: string, status: "VERIFIED" | "REJECTED") {
    if (status === "REJECTED" && !rejectionReason[paymentId]?.trim()) {
      alert("Please provide a rejection reason");
      return;
    }

    try {
      setReviewing(paymentId);
      const updated = await reviewPayment(paymentId, {
        status,
        rejectionReason: rejectionReason[paymentId] || undefined,
      });

      setPayments((prev) =>
        prev.map((p) => (p.id === paymentId ? updated : p))
      );
      setExpandedId(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to review payment");
    } finally {
      setReviewing(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-40 rounded bg-slate-200"></div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-24 rounded-lg bg-slate-200"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const pendingPayments = payments.filter((p) => p.status === "PENDING");
  const reviewedPayments = payments.filter((p) => p.status !== "PENDING");

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <Link href="/trainer/dashboard" className="text-sm text-cyan-600 hover:text-cyan-700">
            ← Back to Dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Payment Review</h1>
          <p className="mt-2 text-slate-600">Review and approve/reject student payments</p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-600">
            <p className="text-sm">{error}</p>
          </div>
        )}

        {/* Pending Payments */}
        {pendingPayments.length > 0 && (
          <div className="mb-12">
            <div className="mb-4 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-amber-500"></div>
              <h2 className="text-xl font-bold text-slate-900">
                Pending Review ({pendingPayments.length})
              </h2>
            </div>

            <div className="space-y-4">
              {pendingPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-lg bg-white shadow-sm ring-1 ring-slate-200"
                >
                  <div
                    onClick={() =>
                      setExpandedId(expandedId === payment.id ? null : payment.id)
                    }
                    className="cursor-pointer p-6 hover:bg-slate-50 transition"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="text-lg font-semibold text-slate-900">
                            {payment.enrollment?.course?.title || "Unknown Course"}
                          </h3>
                          <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                            Pending
                          </span>
                        </div>

                        <div className="mt-3 grid gap-4 md:grid-cols-4">
                          <div>
                            <p className="text-xs text-slate-500 uppercase tracking-wide">Student</p>
                            <p className="mt-1 text-sm font-medium text-slate-900">
                              {payment.enrollment?.user?.name || "Unknown"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500 uppercase tracking-wide">Amount</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">
                              {formatPrice(Number(payment.amount || 0))}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500 uppercase tracking-wide">Transaction</p>
                            <p className="mt-1 text-sm text-slate-600">{payment.transactionRef}</p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500 uppercase tracking-wide">Submitted</p>
                            <p className="mt-1 text-sm text-slate-600">
                              {new Date(payment.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="ml-4 text-slate-400">
                        {expandedId === payment.id ? "▼" : "▶"}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {expandedId === payment.id && (
                    <div className="border-t border-slate-200 bg-slate-50 p-6">
                      {payment.proofUrl && (
                        <div className="mb-6">
                          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                            Proof URL
                          </p>
                          <a
                            href={payment.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 text-sm text-cyan-600 hover:text-cyan-700 break-all"
                          >
                            {payment.proofUrl}
                          </a>
                        </div>
                      )}

                      {/* Rejection Reason Input */}
                      <div className="mb-6">
                        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                          Rejection Reason (if rejecting)
                        </label>
                        <textarea
                          value={rejectionReason[payment.id] || ""}
                          onChange={(e) =>
                            setRejectionReason({
                              ...rejectionReason,
                              [payment.id]: e.target.value,
                            })
                          }
                          placeholder="Explain why this payment is being rejected..."
                          rows={3}
                          className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleReview(payment.id, "VERIFIED")}
                          disabled={reviewing === payment.id}
                          className="flex-1 rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700 transition disabled:opacity-50"
                        >
                          {reviewing === payment.id ? "Processing..." : "✓ Approve"}
                        </button>
                        <button
                          onClick={() => handleReview(payment.id, "REJECTED")}
                          disabled={reviewing === payment.id}
                          className="flex-1 rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 transition disabled:opacity-50"
                        >
                          {reviewing === payment.id ? "Processing..." : "✕ Reject"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reviewed Payments */}
        {reviewedPayments.length > 0 && (
          <div>
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900">
                Review History ({reviewedPayments.length})
              </h2>
            </div>

            <div className="space-y-3">
              {reviewedPayments.map((payment) => {
                const statusColor = getPaymentStatusColor(payment.status);
                const classes = colorClasses[statusColor] || colorClasses.slate;

                return (
                  <div
                    key={payment.id}
                    className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-slate-900">
                            {payment.enrollment?.course?.title || "Unknown Course"}
                          </h3>
                          <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${classes.badge}`}>
                            {getPaymentStatusLabel(payment.status)}
                          </span>
                        </div>

                        <div className="mt-2 text-sm text-slate-600">
                          {payment.enrollment?.user?.name || "Unknown"} •{" "}
                          {formatPrice(Number(payment.amount || 0))} •{" "}
                          {new Date(payment.createdAt).toLocaleDateString()}
                        </div>

                        {payment.rejectionReason && (
                          <div className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">
                            <p className="font-semibold">Rejection reason:</p>
                            <p>{payment.rejectionReason}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {payments.length === 0 && (
          <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-12 text-center">
            <p className="text-slate-600">No payments to review</p>
          </div>
        )}
      </div>
    </div>
  );
}
