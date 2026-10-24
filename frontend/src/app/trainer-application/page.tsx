"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { getCurrentUser } from "@/services/auth";
import { getMyTrainerApplication, submitTrainerApplication } from "@/services/trainer-applications";
import { PublicUser } from "@/types/auth";
import { TrainerApplication } from "@/types/trainer-application";

export default function TrainerApplicationPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [application, setApplication] = useState<TrainerApplication | null>(null);
  const [motivation, setMotivation] = useState("");
  const [experience, setExperience] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    Promise.all([getCurrentUser(), getMyTrainerApplication()])
      .then(([currentUser, currentApplication]) => {
        setUser(currentUser);
        setApplication(currentApplication);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Could not load your application");
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const nextApplication = await submitTrainerApplication({ motivation, experience });
      setApplication(nextApplication);
      setMotivation("");
      setExperience("");
      setSuccess("Your application has been submitted for review.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit your application");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">Loading application...</main>;
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-slate-900">Back to dashboard</Link>
        <section className="mt-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">Teach on Courses Center</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Trainer application</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Share what you teach and the experience you would bring to learners. Our team will review your application.</p>

          {error && <div role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
          {success && <div role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{success}</div>}

          {user?.role !== "USER" ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {user?.role === "TRAINER" ? "Your account is already a trainer account." : "Only student accounts can apply to become trainers."}
            </div>
          ) : application?.status === "PENDING" ? (
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Your application is being reviewed.</p>
              <p className="mt-1">Submitted {new Date(application.createdAt).toLocaleDateString()}.</p>
              <p className="mt-4 whitespace-pre-wrap">{application.motivation}</p>
            </div>
          ) : (
            <>
              {application?.status === "REJECTED" && (
                <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                  <p className="font-semibold">Your previous application was not approved.</p>
                  {application.reviewNote && <p className="mt-1">{application.reviewNote}</p>}
                  <p className="mt-2">You can submit an updated application below.</p>
                </div>
              )}
              <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="trainer-motivation" className="mb-2 block text-sm font-medium text-slate-700">Why would you like to teach here?</label>
                  <textarea id="trainer-motivation" value={motivation} onChange={(event) => setMotivation(event.target.value)} minLength={30} maxLength={3000} required rows={6} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" />
                  <p className="mt-1 text-xs text-slate-500">At least 30 characters.</p>
                </div>
                <div>
                  <label htmlFor="trainer-experience" className="mb-2 block text-sm font-medium text-slate-700">Relevant experience</label>
                  <textarea id="trainer-experience" value={experience} onChange={(event) => setExperience(event.target.value)} maxLength={3000} rows={4} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" />
                </div>
                <button type="submit" disabled={submitting} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? "Submitting..." : "Submit application"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
