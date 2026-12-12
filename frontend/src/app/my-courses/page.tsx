"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getEnrollments, getEnrollmentStatusLabel } from "@/services/enrollments";
import { Enrollment } from "@/types/enrollment";

export default function MyCoursesPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getEnrollments();
        setEnrollments(data);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load enrollments");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-5xl text-slate-600">Loading your courses...</div>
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
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-600">My courses</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">Your enrollments</h1>
          </div>

          <Link
            href="/courses"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Browse courses
          </Link>
        </div>

        {enrollments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            You haven&apos;t enrolled in any course yet.
          </div>
        ) : (
          <div className="space-y-4">
            {enrollments.map((enrollment) => {
              const latestPayment = enrollment.payments[0];
              return (
                <div key={enrollment.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.2em] text-slate-500">{enrollment.course.category.name}</p>
                      <h2 className="mt-2 text-2xl font-bold text-slate-900">{enrollment.course.title}</h2>
                      <p className="mt-1 text-sm text-slate-600">Trainer: {enrollment.course.trainer.name}</p>
                      {(enrollment.status === "ACTIVE" || enrollment.status === "PENDING_PAYMENT") && (
                        <div className="mt-4 space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            Lessons ({enrollment.course.lessons.length})
                          </p>
                          {enrollment.course.lessons.length === 0 ? (
                            <p className="text-sm text-slate-500">No published lessons yet.</p>
                          ) : (
                            enrollment.course.lessons.map((lesson) => (
                              <div key={lesson.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cyan-100 text-xs font-bold text-cyan-700">{lesson.position}</span>
                                <span className="flex-1 text-slate-700">{lesson.title}</span>
                                {enrollment.status === "ACTIVE" && lesson.contentUrl ? (
                                  <Link href={`/learn/${enrollment.id}/${lesson.id}`} className="font-semibold text-cyan-700 hover:text-cyan-800">Open lesson</Link>
                                ) : enrollment.status !== "ACTIVE" ? (
                                  <span className="text-xs text-slate-400">Locked</span>
                                ) : (
                                  <span className="text-xs text-slate-400">Video pending</span>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-start gap-3 md:items-end">
                      <span className="rounded-full bg-cyan-100 px-3 py-1 text-sm font-semibold text-cyan-700">
                        {getEnrollmentStatusLabel(enrollment.status)}
                      </span>

                      {enrollment.status === "PENDING_PAYMENT" && latestPayment?.status === "PENDING" ? (
                        <span className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700">
                          Payment under review
                        </span>
                      ) : enrollment.status === "PENDING_PAYMENT" ? (
                        <>
                          {latestPayment?.status === "REJECTED" && (
                            <p className="text-sm text-red-700">
                              Your last payment was rejected. Submit a new payment to try again.
                            </p>
                          )}
                          <Link
                            href={`/payments/new/${enrollment.id}`}
                            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
                          >
                            {latestPayment?.status === "REJECTED" ? "Try payment again" : "Submit payment"}
                          </Link>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
