"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getTrainerApplications, reviewTrainerApplication } from "@/services/trainer-applications";
import { TrainerApplication } from "@/types/trainer-application";

export default function AdminTrainerApplicationsPage() {
  const [applications, setApplications] = useState<TrainerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    getTrainerApplications()
      .then(setApplications)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Could not load applications");
      })
      .finally(() => setLoading(false));
  }, []);

  async function review(application: TrainerApplication, status: "APPROVED" | "REJECTED") {
    let reviewNote: string | undefined;
    if (status === "APPROVED") {
      if (!window.confirm(`Approve ${application.user.name} as a trainer? Their account role will change to TRAINER.`)) return;
    } else {
      const note = window.prompt("Enter a reason for rejecting this application");
      if (!note?.trim()) return;
      reviewNote = note.trim();
    }

    setBusyId(application.id);
    setError("");
    try {
      await reviewTrainerApplication(application.id, { status, reviewNote });
      setApplications((current) => current.filter((item) => item.id !== application.id));
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not review application");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/dashboard" className="text-sm font-medium text-violet-700 hover:text-violet-900">Back to dashboard</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">People</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">Trainer applications</h1>
          </div>
          <span className="text-sm text-slate-600">{applications.length} pending</span>
        </div>

        {error && <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {loading ? (
          <p className="mt-8 text-slate-600">Loading applications...</p>
        ) : applications.length === 0 ? (
          <p className="mt-8 rounded-lg border border-slate-200 bg-white p-6 text-slate-600">There are no pending trainer applications.</p>
        ) : (
          <div className="mt-6 space-y-4">
            {applications.map((application) => (
              <article key={application.id} className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold text-slate-900">{application.user.name}</h2>
                    <p className="mt-1 text-sm text-slate-600">{application.user.email}</p>
                    <p className="mt-1 text-xs text-slate-500">Submitted {new Date(application.createdAt).toLocaleString()}</p>
                    <h3 className="mt-5 text-sm font-semibold text-slate-800">Motivation</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{application.motivation}</p>
                    {application.experience && (
                      <>
                        <h3 className="mt-4 text-sm font-semibold text-slate-800">Relevant experience</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{application.experience}</p>
                      </>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" disabled={busyId === application.id} onClick={() => void review(application, "APPROVED")} className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Approve</button>
                    <button type="button" disabled={busyId === application.id} onClick={() => void review(application, "REJECTED")} className="rounded-md border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50">Reject</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
