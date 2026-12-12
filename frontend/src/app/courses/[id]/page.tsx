"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { enrollCourse, formatPrice, getCourseById } from "@/services/courses";
import { getCurrentUser } from "@/services/auth";
import { getEnrollments } from "@/services/enrollments";
import { Course } from "@/types/course";
import { PublicUser } from "@/types/auth";
import { Enrollment } from "@/types/enrollment";
import { Alert, Badge, Button, Card, LoadingState, PageContainer } from "@/components/ui";

export default function CourseDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<Course | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [existingEnrollment, setExistingEnrollment] = useState<Enrollment | null>(null);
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
        if (currentUser.role === "USER") {
          const enrollments = await getEnrollments();
          setExistingEnrollment(enrollments.find((enrollment) => enrollment.courseId === data.id) ?? null);
        }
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

    if (existingEnrollment && existingEnrollment.status !== "CANCELLED") {
      if (existingEnrollment.status === "PENDING_PAYMENT") {
        router.push(`/payments/new/${existingEnrollment.id}`);
      } else {
        router.push("/my-courses");
      }
      return;
    }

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
      <main className="min-h-screen bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading course..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="min-h-screen bg-background">
        <PageContainer width="content">
          <Alert variant="error" title="Course unavailable">{error || "Course not found"}</Alert>
        </PageContainer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <PageContainer width="wide">
        <div className="mb-5">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm"
          >
            <span aria-hidden="true" className="rtl:rotate-180">←</span>
            Back to courses
          </Link>
        </div>

        <article>
          <header className="overflow-hidden rounded-dialog border border-border bg-surface shadow-card">
            <div className="relative min-h-44 bg-surface-muted px-6 py-7 sm:min-h-56 sm:px-10 sm:py-9">
              <div className="absolute inset-y-0 start-0 w-1.5 bg-primary" aria-hidden="true" />
              <div className="flex flex-col items-start gap-5">
                <Badge variant="primary">{course.category.name}</Badge>
                <h1 className="max-w-4xl font-display text-h1 font-bold tracking-tight text-foreground">
                  {course.title}
                </h1>
              </div>
            </div>
          </header>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] xl:gap-8">
            <section className="space-y-6">
              <Card padding="lg">
                <p className="text-label font-semibold text-primary">Course overview</p>
                <p className="mt-3 text-base leading-7 text-text-secondary">
                  {course.description || "No description available yet."}
                </p>
              </Card>

              <Card padding="lg">
                <p className="text-label font-semibold text-primary">Your instructor</p>
                <h2 className="mt-2 text-h3 font-semibold text-foreground">{course.trainer.name}</h2>
                <p className="mt-1 break-words text-sm text-text-secondary">{course.trainer.email}</p>
              </Card>
            </section>

            <Card padding="lg" className="lg:sticky lg:top-24">
              <p className="text-label font-semibold text-primary">Enrollment</p>
              <div className="mt-4">
                {course.originalPrice && course.discountPercent > 0 ? (
                  <>
                    <Badge variant="accent">{course.discountPercent}% off</Badge>
                    <p className="mt-3 text-sm text-text-secondary">
                      <span className="sr-only">Original price: </span>
                      <span className="line-through">{formatPrice(course.originalPrice)}</span>
                    </p>
                  </>
                ) : null}
                <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">
                  <span className="sr-only">Price: </span>
                  {formatPrice(course.price)}
                </p>
              </div>

              {user?.role === "USER" && existingEnrollment?.status === "PENDING_PAYMENT" ? (
                existingEnrollment.payments[0]?.status === "PENDING" ? (
                  <Alert variant="warning" title="Payment under review" className="mt-5">
                    <p>You can submit another payment after the current attempt is reviewed.</p>
                    <Link href="/my-courses" className="mt-2 inline-block font-semibold underline underline-offset-4">
                      View my courses
                    </Link>
                  </Alert>
                ) : (
                  <Link
                    href={`/payments/new/${existingEnrollment.id}`}
                    className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {existingEnrollment.payments[0]?.status === "REJECTED" ? "Retry Payment" : "Continue Payment"}
                  </Link>
                )
              ) : user?.role === "USER" &&
                (existingEnrollment?.status === "ACTIVE" || existingEnrollment?.status === "COMPLETED") ? (
                <Link
                  href="/my-courses"
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {existingEnrollment.status === "ACTIVE" ? "Continue Learning" : "View My Courses"}
                </Link>
              ) : user?.role === "USER" ? (
                <Button
                  type="button"
                  onClick={handleEnroll}
                  loading={submitting}
                  className="mt-5 w-full"
                >
                  {submitting
                    ? "Enrolling..."
                    : existingEnrollment?.status === "CANCELLED"
                      ? "Enroll again"
                      : "Enroll now"}
                </Button>
              ) : user?.role === "TRAINER" ? (
                <Link
                  href={course.trainerId === user.id ? "/trainer/courses" : "/trainer/dashboard"}
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {course.trainerId === user.id ? "Manage your course" : "Open trainer dashboard"}
                </Link>
              ) : (
                <Link
                  href="/admin/dashboard"
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Open admin dashboard
                </Link>
              )}

              <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-text-secondary">
                Includes access to lessons, progress tracking, and course updates.
              </p>
            </Card>
          </div>
        </article>
      </PageContainer>
    </main>
  );
}
