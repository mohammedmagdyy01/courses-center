"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPrice, getCourseImage, getCourses, getCourseSummary } from "@/services/courses";
import { Course } from "@/types/course";
import { PaginationControls } from "@/components/pagination-controls";

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function loadCourses() {
      try {
        const data = await getCourses({ page, search });
        setCourses(data.courses.filter((course) => course.isPublished));
        setTotalPages(data.pagination?.totalPages ?? 1);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load courses");
      } finally {
        setLoading(false);
      }
    }

    loadCourses();
  }, [page, search]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-6xl">
          <div className="text-slate-600">Loading courses...</div>
        </div>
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
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-600">Catalog</p>
            <h1 className="mt-2 text-4xl font-bold text-slate-900">Explore courses</h1>
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Dashboard
          </Link>
        </div>

        <form className="mb-6 flex gap-3" onSubmit={(event) => { event.preventDefault(); setPage(1); }}>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search courses..." className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-cyan-500" />
        </form>

        {courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No published courses yet.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {courses.map((course, index) => (
              <article key={course.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className={`h-36 bg-gradient-to-br ${getCourseImage(index)} p-5`}>
                  <div className="flex h-full items-start justify-between">
                    <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                      {course.category.name}
                    </span>
                    <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                      {course.isPublished ? "Live" : "Draft"}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h2 className="text-xl font-bold text-slate-900">{course.title}</h2>
                    <span className="whitespace-nowrap text-right text-lg font-bold text-cyan-700">
                      {course.originalPrice && course.discountPercent > 0 && (
                        <span className="mr-2 text-sm font-medium text-slate-400 line-through">
                          {formatPrice(course.originalPrice)}
                        </span>
                      )}
                      {formatPrice(course.price)}
                    </span>
                  </div>

                  <p className="mb-4 text-sm leading-6 text-slate-600">{getCourseSummary(course)}</p>

                  <div className="mb-5 flex items-center justify-between text-xs text-slate-500">
                    <span>Trainer: {course.trainer.name}</span>
                  </div>

                  <Link
                    href={`/courses/${course.id}`}
                    className="inline-flex rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
                  >
                    View details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
        <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </main>
  );
}
