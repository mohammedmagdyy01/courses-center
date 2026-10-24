"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getTrainerCourses, deleteCourse, formatPrice } from "@/services/trainer";
import { TrainerCourse } from "@/types/trainer";

export default function TrainerCourses() {
  const [courses, setCourses] = useState<TrainerCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    async function loadCourses() {
      try {
        const data = await getTrainerCourses();
        setCourses(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load courses");
      } finally {
        setLoading(false);
      }
    }

    loadCourses();
  }, []);

  async function handleDelete(courseId: string) {
    if (!confirm("Are you sure you want to delete this course?")) return;

    try {
      setDeleting(courseId);
      await deleteCourse(courseId);
      setCourses((prev) => prev.filter((c) => c.id !== courseId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete course");
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-40 rounded bg-slate-200"></div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-lg bg-slate-200"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <Link href="/trainer/dashboard" className="text-sm text-cyan-600 hover:text-cyan-700">
              ← Back to Dashboard
            </Link>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">My Courses</h1>
          </div>
          <Link
            href="/trainer/courses/new"
            className="rounded-lg bg-cyan-600 px-6 py-3 font-semibold text-white hover:bg-cyan-700 transition"
          >
            + New Course
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 text-red-600">
            <p className="text-sm">{error}</p>
          </div>
        )}

        {courses.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-12 text-center">
            <p className="text-slate-600">No courses yet. Create your first course to get started!</p>
            <Link
              href="/trainer/courses/new"
              className="mt-4 inline-block rounded-lg bg-cyan-600 px-6 py-2 font-semibold text-white hover:bg-cyan-700 transition"
            >
              Create Course
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex items-center justify-between rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition"
              >
                  <div className="flex-1">
                  <h3 className="text-lg font-semibold text-slate-900">{course.title}</h3>
                  <div className="mt-2 flex gap-4 text-sm text-slate-600">
                    <span>💰 {formatPrice(Number(course.price))}</span>
                    <span>
                      📚 {course.category?.name || "Uncategorized"}
                    </span>
                    <span>
                      {course.isPublished ? (
                        <span className="text-green-600">✓ Published</span>
                      ) : (
                        <span className="text-amber-600">○ Draft</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Link
                    href={`/trainer/courses/${course.id}/lessons`}
                    className="rounded px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition"
                  >
                    Lessons & Videos
                  </Link>
                  <Link
                    href={`/trainer/courses/${course.id}/edit`}
                    className="rounded px-4 py-2 text-sm font-semibold text-cyan-600 hover:bg-cyan-50 transition"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(course.id)}
                    disabled={deleting === course.id}
                    className="rounded px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                  >
                    {deleting === course.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
