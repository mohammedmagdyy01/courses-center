"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { formatPrice } from "@/services/courses";
import { createPayment, getPaymentMethods, uploadPaymentProof } from "@/services/payments";
import { getEnrollments } from "@/services/enrollments";
import { Enrollment } from "@/types/enrollment";
import { PaymentMethodOption } from "@/types/payment";

export default function PaymentSubmitPage() {
  const params = useParams<{ enrollmentId: string }>();
  const router = useRouter();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [paymentUnderReview, setPaymentUnderReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [transactionRef, setTransactionRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofToken, setProofToken] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [methods, setMethods] = useState<PaymentMethodOption[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");

  useEffect(() => {
    async function load() {
      if (!params?.enrollmentId) return;

      try {
        const enrollments = await getEnrollments();
        const found = enrollments.find((e) => e.id === params.enrollmentId);

        if (!found) {
          setError("Enrollment not found");
          return;
        }

        if (found.status !== "PENDING_PAYMENT") {
          setError("This enrollment has already been paid or is not active");
          return;
        }

        setEnrollment(found);
        if (found.payments[0]?.status === "PENDING") {
          setPaymentUnderReview(true);
          return;
        }

        let paymentMethods: PaymentMethodOption[];
        try {
          paymentMethods = await getPaymentMethods(found.id);
        } catch (methodsError) {
          throw new Error(
            methodsError instanceof Error
              ? `Failed to load payment methods: ${methodsError.message}`
              : "Failed to load payment methods",
          );
        }
        setMethods(paymentMethods);
        if (paymentMethods[0]) setSelectedAccountId(paymentMethods[0].id);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load enrollment");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [params?.enrollmentId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      let uploadedProofToken = proofToken;
      if (proofFile) {
        setUploadingProof(true);
        const uploadedProof = await uploadPaymentProof(proofFile);
        uploadedProofToken = uploadedProof.proofToken;
        setProofToken(uploadedProofToken);
        setProofUrl(uploadedProof.proofUrl);
      }
      await createPayment({
        enrollmentId: enrollment!.id,
        platformPaymentAccountId: selectedAccountId,
        method: methods.find((method) => method.id === selectedAccountId)?.method ?? "MANUAL_TRANSFER",
        transactionRef,
        proofToken: uploadedProofToken,
      });

      setSuccess("Payment submitted successfully! Awaiting admin review.");
      setTimeout(() => {
        router.push("/my-courses");
      }, 2000);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Payment submission failed");
    } finally {
      setUploadingProof(false);
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl text-slate-600">Loading enrollment...</div>
      </main>
    );
  }

  if (error || !enrollment) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          {error || "Enrollment not found"}
        </div>
      </main>
    );
  }

  if (paymentUnderReview) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
          <h1 className="text-xl font-bold">Payment under review</h1>
          <p className="mt-2">Your current payment is being reviewed. You can submit another attempt if it is rejected.</p>
          <Link href="/my-courses" className="mt-4 inline-block font-semibold underline">
            Return to my courses
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6">
          <Link href="/my-courses" className="text-sm font-medium text-cyan-700 hover:underline">
            ← Back to my courses
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-600">Payment submission</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">{enrollment.course.title}</h1>
          </div>

          <div className="mb-8 rounded-2xl bg-slate-50 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">Course price</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatPrice(enrollment.course.price)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-500">Trainer</p>
                <p className="mt-1 font-semibold text-slate-900">{enrollment.course.trainer.name}</p>
              </div>
            </div>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="paymentMethod">
                Payment method *
              </label>
              <select
                id="paymentMethod"
                value={selectedAccountId}
                onChange={(event) => setSelectedAccountId(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white"
                required
              >
                {methods.map((method) => <option key={method.id} value={method.id}>{method.label}</option>)}
              </select>
            </div>

            {methods.find((method) => method.id === selectedAccountId) && (
              <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
                <p className="font-semibold">Transfer to the platform account</p>
                {Object.entries(methods.find((method) => method.id === selectedAccountId)?.instructions ?? {}).map(([key, value]) => value && (
                  <p key={key} className="mt-1"><span className="font-medium">{key.replace(/([A-Z])/g, " $1")}:</span> {value}</p>
                ))}
                {!Object.values(methods.find((method) => method.id === selectedAccountId)?.instructions ?? {}).some(Boolean) && <p className="mt-1">Payment details are not configured yet. Contact platform support.</p>}
              </div>
            )}

            {methods.length === 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                The platform has not configured a payment account yet. Please contact platform support or try again later.
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="transactionRef">
                Transaction Reference *
              </label>
              <input
                id="transactionRef"
                type="text"
                value={transactionRef}
                onChange={(event) => setTransactionRef(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white"
                placeholder="e.g., TXN-2024-001 or bank reference"
                required
              />
              <p className="mt-1 text-xs text-slate-500">
                Usually visible in your bank transfer or payment app
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="proofFile">
                Payment screenshot *
              </label>
              <input
                id="proofFile"
                type="file"
                accept="image/*"
                onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white"
                required={!proofUrl}
              />
              <p className="mt-1 text-xs text-slate-500">
                Upload a clear screenshot of your completed transfer. Maximum size: 10MB.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {success}
              </div>
            )}

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
              <p className="font-semibold">How to pay:</p>
              <p className="mt-1">
                Send {formatPrice(enrollment.course.price)} to the selected platform account. Access is activated only after the platform confirms the transfer in its account records.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting || methods.length === 0}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting || uploadingProof ? "Uploading proof..." : "Submit payment"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
