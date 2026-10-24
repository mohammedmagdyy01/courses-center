"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { acceptAdminInvitation } from "@/services/admin-invitations";

export function AcceptAdminInvitationForm({ token }: { token: string }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await acceptAdminInvitation({ token, name, password });
      setAccepted(true);
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : "This invitation could not be accepted");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <section className="w-full max-w-md rounded-xl bg-white p-7 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-violet-700">Courses Center</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Accept admin invitation</h1>
        {accepted ? (
          <div className="mt-6">
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Your admin account is ready. Sign in with the password you just created.</p>
            <Link href="/login" className="mt-5 inline-flex rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">Go to sign in</Link>
          </div>
        ) : !token ? (
          <p role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">This invitation link is missing its token. Ask an administrator to send a new invitation.</p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-slate-600">Complete your profile and choose a strong password to activate your administrator account.</p>
            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="invite-name" className="mb-1.5 block text-sm font-medium text-slate-700">Your name</label>
                <input id="invite-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required autoComplete="name" className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-violet-600" />
              </div>
              <div>
                <label htmlFor="invite-password" className="mb-1.5 block text-sm font-medium text-slate-700">Create password</label>
                <input id="invite-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={72} required autoComplete="new-password" className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-violet-600" />
                <p className="mt-1.5 text-xs text-slate-500">At least 8 characters with uppercase, lowercase, number, and symbol.</p>
              </div>
              <div>
                <label htmlFor="invite-confirm-password" className="mb-1.5 block text-sm font-medium text-slate-700">Confirm password</label>
                <input id="invite-confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required autoComplete="new-password" className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-violet-600" />
              </div>
              {error && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
              <button type="submit" disabled={submitting} className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "Accepting invitation..." : "Accept invitation"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
