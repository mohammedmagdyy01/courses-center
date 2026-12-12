"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPrice, getCourses, getCourseSummary } from "@/services/courses";
import { Course } from "@/types/course";
import { PaginationControls } from "@/components/pagination-controls";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingState, PageContainer, PageHeader } from "@/components/ui";

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCurrentRequest = true;

    async function loadCourses() {
      setLoading(true);
      setError("");

      try {
        const data = await getCourses({ page, search });
        if (!isCurrentRequest) return;
        setCourses(data.courses.filter((course) => course.isPublished));
        setTotalPages(data.pagination?.totalPages ?? 1);
      } catch (loadError) {
        if (isCurrentRequest) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load courses");
        }
      } finally {
        if (isCurrentRequest) setLoading(false);
      }
    }

    void loadCourses();
    return () => {
      isCurrentRequest = false;
    };
  }, [page, retryCount, search]);

  if (loading) {
    return (
      <main className="min-h-screen bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading courses..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-background">
        <PageContainer width="content">
          <Alert variant="error" title="Courses could not be loaded">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>{error}</p>
              <Button type="button" variant="outline" onClick={() => setRetryCount((count) => count + 1)}>
                Retry
              </Button>
            </div>
          </Alert>
        </PageContainer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <PageContainer width="content">
        <PageHeader
          eyebrow="Course catalog"
          title="Explore courses"
          description="Find a course that fits what you want to learn next."
          actions={(
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center justify-center rounded-control border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Dashboard
            </Link>
          )}
        />

        <form
          className="mb-8"
          role="search"
          onSubmit={(event) => { event.preventDefault(); setPage(1); }}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              type="search"
              aria-label="Search courses"
              placeholder="Search courses..."
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              className="min-h-12"
            />
            <Button type="submit" size="lg" className="shrink-0 sm:min-w-32">
              Search
            </Button>
          </div>
        </form>

        {courses.length === 0 ? (
          <EmptyState
            title="No published courses yet"
            description={search ? "No courses match this search. Try another term." : "Check back soon for new learning opportunities."}
          />
        ) : (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => (
              <article key={course.id} className="h-full">
                <Card padding="none" className="flex h-full flex-col overflow-hidden transition-shadow duration-fast hover:shadow-raised">
                  <div className="relative aspect-[16/9] overflow-hidden bg-surface-muted p-5">
                    <div className="absolute inset-y-0 start-0 w-1 bg-primary" aria-hidden="true" />
                    <div className="relative flex h-full items-start justify-between gap-3">
                      <Badge variant="primary">{course.category.name}</Badge>
                      {course.originalPrice && course.discountPercent > 0 ? (
                        <Badge variant="accent">{course.discountPercent}% off</Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="flex flex-1 flex-col">
                      <h2 className="min-h-14 line-clamp-2 text-h3 font-semibold leading-snug text-foreground">{course.title}</h2>
                      <p className="mt-3 min-h-18 line-clamp-3 text-sm leading-6 text-text-secondary">
                        {getCourseSummary(course)}
                      </p>
                      <p className="mt-4 text-sm text-text-secondary">
                        <span className="font-medium text-foreground">Instructor</span>
                        <span className="mx-2 text-border" aria-hidden="true">·</span>
                        {course.trainer.name}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-border pt-4">
                      <div>
                        {course.originalPrice && course.discountPercent > 0 ? (
                          <p className="text-sm text-text-secondary">
                            <span className="sr-only">Original price: </span>
                            <span className="line-through">{formatPrice(course.originalPrice)}</span>
                          </p>
                        ) : null}
                        <p className="text-lg font-bold text-primary">
                          <span className="sr-only">Price: </span>
                          {formatPrice(course.price)}
                        </p>
                      </div>
                      <Link
                        href={`/courses/${course.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        View course
                      </Link>
                    </div>
                  </div>
                </Card>
              </article>
            ))}
          </div>
        )}
        <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
      </PageContainer>
    </main>
  );
}
