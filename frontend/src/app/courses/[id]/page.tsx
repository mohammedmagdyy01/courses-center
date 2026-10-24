"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { enrollCourse, formatPrice, getCourseById } from "@/services/courses";
import { getCurrentUser } from "@/services/auth";
import { Course } from "@/types/course";
import { PublicUser } from "@/types/auth";

export default function CourseDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadCourse() {
      if (!params?.id) return;

      try {
        const [data, currentUser] = await Promise.all([getCourseById(params.id), getCurrentUser()]);
        setCourse(data);
        setUser(currentUser);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load course");
      } finally {
        setLoading(false);
      }
    }

    loadCourse();
  }, [params?.id]);

  async function handleEnroll() {
    if (!params?.id) return;

    try {
      setSubmitting(true);
      const response = await enrollCourse(params.id);
      router.push(`/payments/new/${response.enrollment.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Enrollment failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-4xl text-slate-600">Loading course...</div>
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          {error || "Course not found"}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <Link href="/courses" className="text-sm font-medium text-cyan-700 hover:underline">
            ← Back to courses
          </Link>
        </div>

        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="h-48 bg-gradient-to-br from-cyan-500 to-blue-600 p-8">
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
              {course.category.name}
            </span>
          </div>

          <div className="grid gap-8 p-8 lg:grid-cols-[1.7fr_0.9fr]">
            <div>
              <div className="mb-4 flex items-center justify-between gap-4">
                <h1 className="text-3xl font-bold text-slate-900">{course.title}</h1>
                <span className="text-right text-2xl font-black text-cyan-700">
                  {course.originalPrice && course.discountPercent > 0 && (
                    <span className="mr-2 text-base font-medium text-slate-400 line-through">
                      {formatPrice(course.originalPrice)}
                    </span>
                  )}
                  {formatPrice(course.price)}
                </span>
              </div>

              <p className="mb-6 text-slate-600">{course.description || "No description available yet."}</p>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-800">Trainer:</span> {course.trainer.name}
                </p>
                <p className="mt-2">
                  <span className="font-semibold text-slate-800">Email:</span> {course.trainer.email}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Enrollment</p>
              <p className="mt-4 text-3xl font-black text-slate-900">{formatPrice(course.price)}</p>

              {user?.role === "USER" ? (
                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={submitting}
                  className="mt-6 w-full rounded-xl bg-cyan-600 px-4 py-3 font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? "Enrolling..." : "Enroll now"}
                </button>
              ) : user?.role === "TRAINER" ? (
                <Link
                  href={course.trainerId === user.id ? "/trainer/courses" : "/trainer/dashboard"}
                  className="mt-6 block w-full rounded-xl bg-slate-900 px-4 py-3 text-center font-semibold text-white transition hover:bg-slate-700"
                >
                  {course.trainerId === user.id ? "Manage your course" : "Open trainer dashboard"}
                </Link>
              ) : (
                <Link
                  href="/admin/dashboard"
                  className="mt-6 block w-full rounded-xl bg-slate-900 px-4 py-3 text-center font-semibold text-white transition hover:bg-slate-700"
                >
                  Open admin dashboard
                </Link>
              )}

              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                Includes access to lessons, progress tracking, and course updates.
              </div>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
