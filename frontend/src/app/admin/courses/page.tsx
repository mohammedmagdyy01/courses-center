"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingState, PageContainer, PageHeader } from "@/components/ui";
import { PaginationControls } from "@/components/pagination-controls";
import { updateAdminCoursePublication } from "@/services/admin";
import { formatPrice, getCourses } from "@/services/courses";
import type { Course } from "@/types/course";

const pageSize = 12;

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [updatingCourseId, setUpdatingCourseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadCourses() {
      setLoading(true);
      setCourses([]);
      setError(null);
      setNotice(null);

      try {
        const result = await getCourses({ page, pageSize, search });
        if (!active) return;
        setCourses(result.courses);
        setTotalPages(result.pagination?.totalPages ?? 1);
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load courses");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCourses();
    return () => {
      active = false;
    };
  }, [page, refreshKey, search]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function handlePublicationChange(course: Course) {
    const nextPublishedState = !course.isPublished;
    setUpdatingCourseId(course.id);
    setError(null);
    setNotice(null);

    try {
      const updatedCourse = await updateAdminCoursePublication(course.id, nextPublishedState);
      setCourses((current) => current.map((item) => item.id === updatedCourse.id ? updatedCourse : item));
      setNotice(`"${updatedCourse.title}" is now ${updatedCourse.isPublished ? "published" : "unpublished"}.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update course publication");
    } finally {
      setUpdatingCourseId(null);
    }
  }

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="content">
        <PageHeader
          eyebrow="Catalog management"
          title="Course Publishing"
          description="Review course details and manage whether each course is visible to learners."
          actions={(
            <Link
              href="/admin/dashboard"
              className="inline-flex min-h-10 items-center justify-center rounded-control border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Admin Dashboard
            </Link>
          )}
        />

        <form
          role="search"
          onSubmit={handleSearch}
          className="mb-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="search"
              aria-label="Search courses"
              placeholder="Search course titles and descriptions..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="min-h-12"
            />
            <Button type="submit" size="lg" className="shrink-0 sm:min-w-32">
              Search
            </Button>
          </div>
        </form>

        {error ? (
          <Alert variant="error" title="Course request failed">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>{error}</p>
              <Button type="button" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
                Reload courses
              </Button>
            </div>
          </Alert>
        ) : null}

        {notice ? (
          <Alert variant="success" title="Publication status updated" className="mb-6">
            {notice}
          </Alert>
        ) : null}

        {loading ? (
          <LoadingState label="Loading courses..." className="min-h-64" />
        ) : error && courses.length === 0 ? null : courses.length === 0 ? (
          <EmptyState
            title={search ? "No matching courses" : "No courses available"}
            description={search ? "Try another search term." : "Courses created by Trainers will appear here for publication management."}
          />
        ) : (
          <section aria-label="Courses and publication status" className="space-y-4">
            {courses.map((course) => (
              <Card key={course.id} padding="md">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="break-words text-h3 font-semibold text-foreground">{course.title}</h2>
                      <Badge variant={course.isPublished ? "success" : "neutral"}>
                        {course.isPublished ? "Published" : "Unpublished"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-text-secondary">
                      {course.category.name} <span aria-hidden="true">·</span> {course.trainer.name}
                    </p>
                    <p className="mt-2 text-sm font-medium text-foreground">
                      {formatPrice(course.price)}
                      {course.discountPercent > 0 ? ` · ${course.discountPercent}% discount` : ""}
                    </p>
                    {course.description ? (
                      <p className="mt-3 line-clamp-2 max-w-3xl text-sm leading-6 text-text-secondary">
                        {course.description}
                      </p>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    variant={course.isPublished ? "outline" : "primary"}
                    loading={updatingCourseId === course.id}
                    disabled={updatingCourseId !== null && updatingCourseId !== course.id}
                    onClick={() => { void handlePublicationChange(course); }}
                    className="w-full shrink-0 sm:w-auto"
                    aria-label={`${course.isPublished ? "Unpublish" : "Publish"} ${course.title}`}
                  >
                    {course.isPublished ? "Unpublish" : "Publish"}
                  </Button>
                </div>
              </Card>
            ))}
          </section>
        )}

        {!loading && !error ? (
          <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
        ) : null}
      </PageContainer>
    </main>
  );
}
