"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { verifyEmail } from "@/services/auth";

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await verifyEmail(email, code);
      router.push("/dashboard");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
        <p className="text-center text-sm font-semibold uppercase tracking-[0.2em] text-cyan-600">Courses Center</p>
        <h1 className="mt-3 text-center text-3xl font-bold text-slate-900">Verify your email</h1>
        <p className="mt-3 text-center text-sm text-slate-600">Enter the 6-digit code sent to {email || "your email"}.</p>
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <input
            aria-label="Verification code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-center text-2xl tracking-[0.5em] text-slate-900 outline-none focus:border-cyan-500 focus:bg-white"
            placeholder="000000"
            required
          />
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <button type="submit" disabled={submitting || code.length !== 6 || !email} className="w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-70">
            {submitting ? "Verifying..." : "Verify email"}
          </button>
        </form>
        <Link href="/login" className="mt-6 block text-center text-sm font-semibold text-cyan-600 hover:text-cyan-700">Back to login</Link>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">Loading...</main>}><VerifyEmailForm /></Suspense>;
}