"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getTrainerPayments,
  getPaymentStatusLabel,
  getPaymentStatusColor,
  formatPrice,
} from "@/services/trainer";
import { confirmTrainerPayout, disputeTrainerPayout, getTrainerBalance, getTrainerPayouts } from "@/services/payments";
import { TrainerPayment } from "@/types/trainer";
import { TrainerPayout } from "@/types/payment";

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
  const [availableBalance, setAvailableBalance] = useState(0);
  const [payouts, setPayouts] = useState<TrainerPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [receiptConfirmed, setReceiptConfirmed] = useState<Record<string, boolean>>({});
  const [confirmationNote, setConfirmationNote] = useState<Record<string, string>>({});
  const [confirmingPayoutId, setConfirmingPayoutId] = useState<string | null>(null);
  const [disputingPayoutId, setDisputingPayoutId] = useState<string | null>(null);

  useEffect(() => {
    async function loadPayments() {
      try {
        const [data, balance, payoutHistory] = await Promise.all([
          getTrainerPayments(),
          getTrainerBalance(),
          getTrainerPayouts(),
        ]);
        setPayments(data);
        setAvailableBalance(balance.availableBalance);
        setPayouts(payoutHistory);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load payments");
      } finally {
        setLoading(false);
      }
    }

    loadPayments();
  }, []);

  async function handleConfirmPayout(event: React.FormEvent<HTMLFormElement>, payout: TrainerPayout) {
    event.preventDefault();
    if (!receiptConfirmed[payout.id]) return;

    setConfirmingPayoutId(payout.id);
    setError(null);
    try {
      const updated = await confirmTrainerPayout(payout.id, {
        confirmed: true,
        confirmationNote: confirmationNote[payout.id]?.trim() || undefined,
      });
      setPayouts((current) => current.map((item) => item.id === payout.id ? updated : item));
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Could not confirm payout receipt");
    } finally {
      setConfirmingPayoutId(null);
    }
  }

  async function handleDisputePayout(payout: TrainerPayout) {
    const disputeNote = window.prompt("Explain why you did not receive this transfer. Please include what you checked.");
    if (!disputeNote?.trim()) return;

    setDisputingPayoutId(payout.id);
    setError(null);
    try {
      const updated = await disputeTrainerPayout(payout.id, disputeNote.trim());
      setPayouts((current) => current.map((item) => item.id === payout.id ? updated : item));
    } catch (disputeError) {
      setError(disputeError instanceof Error ? disputeError.message : "Could not dispute payout receipt");
    } finally {
      setDisputingPayoutId(null);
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
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Course payment status</h1>
          <p className="mt-2 text-slate-600">The platform verifies transfers and manages trainer payouts.</p>
        </div>

        <section className="mb-8 rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm font-medium text-slate-600">Available trainer balance</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{formatPrice(availableBalance)}</p>
          <p className="mt-2 text-sm text-slate-500">This balance includes verified platform payments after commission, minus recorded payouts.</p>
          {payouts.length > 0 && (
            <div className="mt-5 border-t border-slate-200 pt-4">
              <h2 className="text-sm font-semibold text-slate-800">Recent payouts</h2>
              <div className="mt-2 divide-y divide-slate-100">
                {payouts.slice(0, 5).map((payout) => (
                  <article key={payout.id} className="py-3">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="text-slate-600">{new Date(payout.paidAt).toLocaleDateString()} · {payout.transferReference}</span>
                      <span className="font-semibold text-slate-900">{formatPrice(Number(payout.amount))}</span>
                    </div>
                    <p className={`mt-1 text-xs font-medium ${payout.status === "CONFIRMED" ? "text-emerald-700" : payout.status === "CANCELLED" ? "text-slate-600" : payout.status === "DISPUTED" ? "text-rose-800" : "text-amber-800"}`}>
                      {payout.status === "CONFIRMED"
                        ? payout.trainerConfirmedAt
                          ? `You confirmed receipt on ${new Date(payout.trainerConfirmedAt).toLocaleDateString()}`
                          : "Admin resolved the dispute and verified the transfer"
                        : payout.status === "CANCELLED"
                          ? "Payout cancelled after review"
                          : payout.status === "DISPUTED"
                            ? "Receipt disputed · under admin review"
                            : "Transfer sent · awaiting your confirmation"}
                    </p>
                    {payout.disputeNote && <p className="mt-2 rounded bg-rose-50 p-2 text-sm text-rose-800">Your report: {payout.disputeNote}</p>}
                    {payout.resolutionNote && <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700">Admin resolution: {payout.resolutionNote}</p>}
                    {payout.status === "AWAITING_CONFIRMATION" && (
                      <form className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-4" onSubmit={(event) => void handleConfirmPayout(event, payout)}>
                        <p className="text-sm font-semibold text-amber-950">Confirm that this payout reached you</p>
                        <p className="mt-1 text-sm text-amber-900">{payout.payoutAccountLabel} · {payout.payoutMethod} · {payout.payoutDestination}</p>
                        <p className="mt-1 text-sm text-amber-900">Transfer reference: {payout.transferReference}</p>
                        <label className="mt-3 flex items-start gap-2 text-sm text-amber-950">
                          <input type="checkbox" checked={receiptConfirmed[payout.id] ?? false} onChange={(event) => setReceiptConfirmed((current) => ({ ...current, [payout.id]: event.target.checked }))} className="mt-0.5" />
                          I confirm that I received this amount in my account.
                        </label>
                        <textarea value={confirmationNote[payout.id] ?? ""} onChange={(event) => setConfirmationNote((current) => ({ ...current, [payout.id]: event.target.value }))} maxLength={500} rows={2} placeholder="Optional note" className="mt-3 w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm" />
                        <button type="submit" disabled={!receiptConfirmed[payout.id] || confirmingPayoutId === payout.id} className="mt-3 rounded-md bg-emerald-800 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                          {confirmingPayoutId === payout.id ? "Confirming..." : "Confirm receipt"}
                        </button>
                        <button type="button" onClick={() => void handleDisputePayout(payout)} disabled={disputingPayoutId === payout.id} className="mt-3 ml-3 rounded-md border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 disabled:opacity-50">
                          {disputingPayoutId === payout.id ? "Submitting..." : "I did not receive this"}
                        </button>
                      </form>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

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

                      <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm text-cyan-800">
                        This transfer is awaiting verification by the platform finance team.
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
