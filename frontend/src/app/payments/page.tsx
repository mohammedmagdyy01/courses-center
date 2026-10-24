"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPrice } from "@/services/courses";
import { getPayments } from "@/services/payments";
import { Payment } from "@/types/payment";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getPayments();
        setPayments(data);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load payments");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-5xl text-slate-600">Loading payments...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          {error}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-600">Payments</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">Payment history</h1>
          </div>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Dashboard
          </Link>
        </div>

        {payments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No payments yet.
          </div>
        ) : (
          <div className="space-y-4">
            {payments.map((payment) => (
              <div key={payment.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm uppercase tracking-[0.2em] text-slate-500">
                      {payment.enrollment.course.title}
                    </p>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">
                      {payment.enrollment.user.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Ref: {payment.transactionRef}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Submitted {new Date(payment.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-3 md:items-end">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Amount</p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatPrice(payment.amount)}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${
                        payment.status === "VERIFIED"
                          ? "bg-emerald-100 text-emerald-700"
                          : payment.status === "REFUNDED"
                            ? "bg-slate-100 text-slate-700"
                          : payment.status === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {payment.status}
                    </span>
                  </div>
                </div>

                {payment.rejectionReason && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    Rejection reason: {payment.rejectionReason}
                  </div>
                )}
                {payment.refund && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    Full refund recorded: {formatPrice(payment.refund.amount)} · Reference {payment.refund.refundReference}
                    <p className="mt-1">{payment.refund.reason}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
