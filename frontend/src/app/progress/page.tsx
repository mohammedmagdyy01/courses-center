"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { calculateProgressPercentage, getProgress, getStatusColor } from "@/services/progress";
import { ProgressItem } from "@/types/progress";

export default function ProgressPage() {
  const [progress, setProgress] = useState<ProgressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const data = await getProgress();
        setProgress(data);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load progress");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-5xl text-slate-600">Loading progress...</div>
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
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-600">Learning</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">Your progress</h1>
          </div>

          <Link
            href="/my-courses"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            My courses
          </Link>
        </div>

        {progress.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No active enrollments yet.
          </div>
        ) : (
          <div className="space-y-5">
            {progress.map((enrollment) => {
              const completedCount = enrollment.progress.filter((p) => p.completedAt).length;
              const totalLessons = enrollment.course.lessons.length;
              const percentage = calculateProgressPercentage(totalLessons, completedCount);

              return (
                <div
                  key={enrollment.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Course</p>
                      <h2 className="mt-2 text-2xl font-bold text-slate-900">
                        {enrollment.course.title}
                      </h2>
                    </div>

                    <span className={`rounded-full px-3 py-1 text-sm font-semibold ${getStatusColor(enrollment.status)}`}>
                      {enrollment.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {totalLessons > 0 ? (
                    <>
                      <div className="mb-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm text-slate-600">
                            {completedCount} of {totalLessons} lessons completed
                          </p>
                          <p className="font-semibold text-slate-900">{percentage}%</p>
                        </div>

                        <div className="h-2 w-full rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-cyan-500 transition-all duration-300"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        {enrollment.course.lessons.map((lesson) => {
                          const lessonProgress = enrollment.progress.find((item) => item.lessonId === lesson.id);
                          return (
                            <div
                              key={lesson.id}
                              className="rounded-lg bg-slate-50 p-3"
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-lg">{lessonProgress?.completedAt ? "✓" : "○"}</span>
                                <span className={lessonProgress?.completedAt ? "text-sm text-slate-600 line-through" : "text-sm text-slate-900"}>
                                  Lesson {lesson.position}: {lesson.title}
                                </span>
                                {lesson.contentUrl && (
                                  <Link href={`/learn/${enrollment.id}/${lesson.id}`} className="ml-auto text-xs font-semibold text-cyan-700 hover:text-cyan-800">Open player</Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="text-sm text-slate-500">No lessons available yet.</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
