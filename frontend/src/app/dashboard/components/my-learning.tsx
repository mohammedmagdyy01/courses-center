import Link from "next/link";
import { Alert, Badge, Card, EmptyState, LoadingState } from "@/components/ui";
import { getEnrollmentStatusLabel } from "@/services/enrollments";
import { calculateProgressPercentage } from "@/services/progress";
import type { Enrollment } from "@/types/enrollment";
import type { ProgressItem } from "@/types/progress";

type MyLearningProps = {
  enrollments: Enrollment[] | null;
  enrollmentsLoading: boolean;
  enrollmentsError: string | null;
  progress: ProgressItem[] | null;
  progressLoading: boolean;
  progressError: string | null;
  onRetryEnrollments: () => void;
};

const enrollmentVariants: Record<Enrollment["status"], "warning" | "success" | "primary" | "neutral"> = {
  PENDING_PAYMENT: "warning",
  ACTIVE: "success",
  COMPLETED: "primary",
  CANCELLED: "neutral",
};

function getCourseProgress(enrollment: Enrollment, progress: ProgressItem[] | null) {
  const progressItem = progress?.find((item) => item.id === enrollment.id);
  if (
    !progressItem
    || (progressItem.status !== "ACTIVE" && progressItem.status !== "COMPLETED")
  ) {
    return null;
  }

  const totalLessons = progressItem.course.lessons.length;
  if (totalLessons === 0) return { totalLessons, completedLessons: 0, percentage: 0 };

  const completedIds = new Set(
    progressItem.progress
      .filter((item) => item.completedAt)
      .map((item) => item.lessonId),
  );
  const completedLessons = progressItem.course.lessons
    .filter((lesson) => completedIds.has(lesson.id))
    .length;

  return {
    totalLessons,
    completedLessons,
    percentage: calculateProgressPercentage(totalLessons, completedLessons),
  };
}

export function MyLearning({
  enrollments,
  enrollmentsLoading,
  enrollmentsError,
  progress,
  progressLoading,
  progressError,
  onRetryEnrollments,
}: MyLearningProps) {
  return (
    <section aria-labelledby="my-learning-title">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-label font-semibold text-primary">Your courses</p>
          <h2 id="my-learning-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
            My learning
          </h2>
        </div>
        <Link href="/my-courses" className="shrink-0 text-sm font-semibold text-primary hover:underline hover:underline-offset-4">
          View all
        </Link>
      </div>

      {enrollmentsLoading ? (
        <Card padding="lg">
          <LoadingState label="Loading your courses..." />
        </Card>
      ) : enrollmentsError ? (
        <Alert variant="error" title="Your courses could not be loaded">
          <p>{enrollmentsError}</p>
          <button type="button" onClick={onRetryEnrollments} className="mt-3 font-semibold underline underline-offset-4">
            Try again
          </button>
        </Alert>
      ) : !enrollments?.length ? (
        <EmptyState
          title="Your learning starts here"
          description="You don’t have an enrollment to show yet. Explore the catalog when you’re ready."
          action={
            <Link
              href="/courses"
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Browse courses
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {enrollments.slice(0, 3).map((enrollment) => {
            const courseProgress = enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED"
              ? getCourseProgress(enrollment, progress)
              : null;
            const latestPayment = enrollment.payments[0];

            return (
              <Card key={enrollment.id} padding="md" className="transition-colors hover:border-primary/30">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-secondary">
                      {enrollment.course.category.name}
                    </p>
                    <h3 className="mt-1 truncate text-lg font-semibold text-foreground">
                      <Link href={`/courses/${enrollment.course.id}`} className="rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                        {enrollment.course.title}
                      </Link>
                    </h3>
                    <p className="mt-1 text-sm text-text-secondary">
                      With {enrollment.course.trainer.name}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <Badge variant={enrollmentVariants[enrollment.status]}>
                      {getEnrollmentStatusLabel(enrollment.status)}
                    </Badge>
                    {enrollment.status === "PENDING_PAYMENT" && latestPayment?.status === "PENDING" ? (
                      <span className="text-xs text-text-secondary">Payment under review</span>
                    ) : null}
                    {enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED" ? (
                      progressLoading ? (
                        <span className="text-xs text-text-secondary">Updating progress...</span>
                      ) : progressError ? (
                        <span className="text-xs text-text-secondary">Progress unavailable</span>
                      ) : courseProgress?.totalLessons ? (
                        <span className="text-xs font-medium text-text-secondary">
                          {courseProgress.completedLessons}/{courseProgress.totalLessons} lessons · {courseProgress.percentage}%
                        </span>
                      ) : courseProgress ? (
                        <span className="text-xs text-text-secondary">No published lessons yet</span>
                      ) : (
                        <span className="text-xs text-text-secondary">Progress unavailable</span>
                      )
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
          {enrollments.length > 3 && (
            <p className="pt-1 text-sm text-text-secondary">
              Showing 3 of {enrollments.length} enrollments.{" "}
              <Link href="/my-courses" className="font-semibold text-primary hover:underline hover:underline-offset-4">
                See all courses
              </Link>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
