"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  getTrainerApplicationDemoPlayback,
  getTrainerApplications,
  reviewTrainerApplication,
} from "@/services/trainer-applications";
import {
  TrainerApplication,
  TrainerApplicationStatus,
} from "@/types/trainer-application";

const pageSize = 20;
const statusOptions: Array<TrainerApplicationStatus | "ALL"> = [
  "PENDING",
  "DRAFT",
  "APPROVED",
  "REJECTED",
  "ALL",
];

export default function AdminTrainerApplicationsPage() {
  const [applications, setApplications] = useState<TrainerApplication[]>([]);
  const [status, setStatus] = useState<TrainerApplicationStatus | "ALL">("PENDING");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [demoUrls, setDemoUrls] = useState<Record<string, string>>({});
  const [demoBusyId, setDemoBusyId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    getTrainerApplications(status, page, pageSize)
      .then((result) => {
        if (!active) return;
        if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
          setPage(result.pagination.totalPages);
          return;
        }
        setApplications(result.applications);
        setTotal(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load applications");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, refreshKey, status]);

  async function review(application: TrainerApplication, nextStatus: "APPROVED" | "REJECTED") {
    let reviewNote: string | undefined;
    if (nextStatus === "APPROVED") {
      if (!window.confirm(`Approve ${application.user.name} as a trainer? Their account role will change to TRAINER.`)) return;
    } else {
      const note = window.prompt("Enter a reason for rejecting this application");
      if (!note?.trim()) return;
      reviewNote = note.trim();
    }

    setBusyId(application.id);
    setLoading(true);
    setError("");
    try {
      await reviewTrainerApplication(application.id, {
        status: nextStatus,
        reviewNote,
        expectedRevision: application.revision,
      });
      setRefreshKey((current) => current + 1);
    } catch (reviewError) {
      const message = reviewError instanceof Error ? reviewError.message : "Could not review application";
      setError(message);
      if (message.includes("changed") || message.includes("refresh")) {
        setRefreshKey((current) => current + 1);
      } else {
        setLoading(false);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function loadDemo(applicationId: string) {
    setDemoBusyId(applicationId);
    setError("");
    try {
      const playback = await getTrainerApplicationDemoPlayback(applicationId);
      setDemoUrls((current) => ({ ...current, [applicationId]: playback.url }));
    } catch (playbackError) {
      setError(playbackError instanceof Error ? playbackError.message : "Could not load teaching demo");
    } finally {
      setDemoBusyId(null);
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
          <label className="text-sm font-medium text-slate-700">
            Status
            <select
              value={status}
              onChange={(event) => {
                setLoading(true);
                setError("");
                setStatus(event.target.value as TrainerApplicationStatus | "ALL");
                setPage(1);
                setDemoUrls({});
              }}
              className="ml-2 rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              {statusOptions.map((option) => <option key={option} value={option}>{option === "ALL" ? "All statuses" : option}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2 text-sm text-slate-600">{total} application{total === 1 ? "" : "s"}</p>

        {error && <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {loading ? (
          <p className="mt-8 text-slate-600">Loading applications...</p>
        ) : applications.length === 0 ? (
          <p className="mt-8 rounded-lg border border-slate-200 bg-white p-6 text-slate-600">There are no applications for this status.</p>
        ) : (
          <div className="mt-6 space-y-4">
            {applications.map((application) => (
              <article key={application.id} className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold text-slate-900">{application.user.name}</h2>
                    <p className="mt-1 text-sm text-slate-600">{application.user.email}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {application.status} · Updated {new Date(application.updatedAt).toLocaleString()} · Revision {application.revision}
                    </p>
                    <ProfileSection title="Motivation">
                      <ProfileText>{application.motivation || "Not provided."}</ProfileText>
                    </ProfileSection>
                    {application.experience && (
                      <ProfileSection title="Relevant experience (legacy)">
                        <ProfileText>{application.experience}</ProfileText>
                      </ProfileSection>
                    )}
                    {application.professionalBio && (
                      <ProfileSection title="Professional bio"><ProfileText>{application.professionalBio}</ProfileText></ProfileSection>
                    )}
                    {(application.linkedinUrl || application.githubUrl || application.websiteUrl) && (
                      <ProfileSection title="Professional links">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                          {application.linkedinUrl && <SafeLink href={application.linkedinUrl}>LinkedIn</SafeLink>}
                          {application.githubUrl && <SafeLink href={application.githubUrl}>GitHub</SafeLink>}
                          {application.websiteUrl && <SafeLink href={application.websiteUrl}>Website</SafeLink>}
                        </div>
                      </ProfileSection>
                    )}
                    {application.education.length > 0 && (
                      <ProfileSection title="Education">
                        <ul className="space-y-3">
                          {application.education.map((entry) => (
                            <li key={entry.id} className="text-sm text-slate-700">
                              <p className="font-medium">{entry.degree}{entry.fieldOfStudy ? ` · ${entry.fieldOfStudy}` : ""}</p>
                              <p>{entry.institution}{entry.graduationYear ? ` · ${entry.graduationYear}` : ""}</p>
                              {entry.description && <p className="mt-1 whitespace-pre-wrap">{entry.description}</p>}
                            </li>
                          ))}
                        </ul>
                      </ProfileSection>
                    )}
                    {application.workExperience.length > 0 && (
                      <ProfileSection title="Work experience">
                        <ul className="space-y-3">
                          {application.workExperience.map((entry) => (
                            <li key={entry.id} className="text-sm text-slate-700">
                              <p className="font-medium">{entry.position} · {entry.company}</p>
                              <p>{formatDate(entry.startDate)} – {entry.isCurrent ? "Present" : entry.endDate ? formatDate(entry.endDate) : "End date unavailable"}</p>
                              {entry.description && <p className="mt-1 whitespace-pre-wrap">{entry.description}</p>}
                            </li>
                          ))}
                        </ul>
                      </ProfileSection>
                    )}
                    {(application.teachingExperienceDuration || application.teachingExperienceDescription) && (
                      <ProfileSection title="Teaching experience">
                        {application.teachingExperienceDuration && <p className="text-sm font-medium text-slate-700">{application.teachingExperienceDuration}</p>}
                        {application.teachingExperienceDescription && <ProfileText>{application.teachingExperienceDescription}</ProfileText>}
                      </ProfileSection>
                    )}
                    {application.expertise.length > 0 && (
                      <ProfileSection title="Expertise">
                        <div className="flex flex-wrap gap-2">
                          {application.expertise.map((item) => <span key={item} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900">{item}</span>)}
                        </div>
                      </ProfileSection>
                    )}
                    {application.portfolio.length > 0 && (
                      <ProfileSection title="Portfolio">
                        <ul className="space-y-3">
                          {application.portfolio.map((entry) => (
                            <li key={entry.id} className="text-sm">
                              <SafeLink href={entry.projectUrl}>{entry.title}</SafeLink>
                              {entry.description && <p className="mt-1 whitespace-pre-wrap text-slate-700">{entry.description}</p>}
                            </li>
                          ))}
                        </ul>
                      </ProfileSection>
                    )}
                    <ProfileSection title="Teaching demo">
                      {application.teachingDemo ? (
                        <div>
                          <p className="text-sm text-slate-600">
                            {application.teachingDemo.format || "Video"} · {formatBytes(application.teachingDemo.bytes)}
                            {application.teachingDemo.durationSeconds ? ` · ${Math.round(application.teachingDemo.durationSeconds)} seconds` : ""}
                          </p>
                          {demoUrls[application.id] ? (
                            <>
                              <video className="mt-3 max-h-96 w-full rounded-lg bg-black" controls src={demoUrls[application.id]}>
                                Your browser does not support video playback.
                              </video>
                              <button type="button" disabled={demoBusyId === application.id} onClick={() => void loadDemo(application.id)} className="mt-2 text-sm font-medium text-violet-700 underline disabled:opacity-50">
                                Refresh secure playback
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={demoBusyId === application.id}
                              onClick={() => void loadDemo(application.id)}
                              className="mt-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              {demoBusyId === application.id ? "Loading demo..." : "Load secure playback"}
                            </button>
                          )}
                        </div>
                      ) : <p className="text-sm text-slate-500">No teaching demo attached.</p>}
                    </ProfileSection>
                    {application.reviewNote && (
                      <ProfileSection title="Review note"><ProfileText>{application.reviewNote}</ProfileText></ProfileSection>
                    )}
                  </div>
                  {application.status === "PENDING" && (
                    <div className="flex shrink-0 gap-2">
                      <button type="button" disabled={busyId === application.id} onClick={() => void review(application, "APPROVED")} className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Approve</button>
                      <button type="button" disabled={busyId === application.id} onClick={() => void review(application, "REJECTED")} className="rounded-md border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50">Reject</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav aria-label="Trainer application pages" className="mt-6 flex items-center justify-between">
            <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-50">Previous</button>
            <span className="text-sm text-slate-600">Page {page} of {totalPages}</span>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-50">Next</button>
          </nav>
        )}
      </div>
    </main>
  );
}

function ProfileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-800">{title}</h3>
      {children}
    </section>
  );
}

function ProfileText({ children }: { children: ReactNode }) {
  return <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{children}</p>;
}

function SafeLink({ href, children }: { href: string; children: ReactNode }) {
  return isSafeHttpsUrl(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-violet-700 underline hover:text-violet-900">{children}</a>
    : <span className="text-slate-700">{children}</span>;
}

function isSafeHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function formatBytes(bytes: number | null) {
  if (bytes === null) return "Size unavailable";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
