import Link from "next/link";
import { Alert, Badge, Button, Card } from "@/components/ui";
import type { TrainerPayout } from "@/types/payment";
import type { TrainerCourse } from "@/types/trainer";

type TrainerDashboardContentProps = {
  courses: TrainerCourse[];
  totalCourses: number;
  payouts: TrainerPayout[];
  payoutLoading: boolean;
  payoutError: boolean;
  onRetryPayouts: () => void;
};

function getTimestamp(value: string) {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getRecentlyUpdatedCourses(courses: TrainerCourse[]) {
  return [...courses]
    .sort((a, b) => getTimestamp(b.updatedAt) - getTimestamp(a.updatedAt))
    .slice(0, 3);
}

function getAwaitingConfirmationPayout(payouts: TrainerPayout[]) {
  return [...payouts]
    .filter((payout) => payout.status === "AWAITING_CONFIRMATION")
    .sort((a, b) => getTimestamp(b.paidAt) - getTimestamp(a.paidAt))[0];
}

function CoursePreview({ course }: { course: TrainerCourse }) {
  const categoryName = course.category?.name;
  const displayedDate = formatDate(course.updatedAt);

  return (
    <li className="flex min-w-0 flex-col gap-4 py-5 first:pt-0 last:pb-0 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="break-words text-h3 font-semibold tracking-tight text-foreground">
            {course.title}
          </h3>
          <Badge variant={course.isPublished ? "success" : "warning"}>
            {course.isPublished ? "Published" : "Draft"}
          </Badge>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-text-secondary">
          {categoryName ? <span>{categoryName}</span> : null}
          <time dateTime={course.updatedAt}>Updated {displayedDate}</time>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:shrink-0 lg:justify-end">
        <Link
          href={`/trainer/courses/${course.id}/edit`}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline hover:underline-offset-4 focus-visible:rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Continue editing
        </Link>
        <Link
          href={`/trainer/courses/${course.id}/lessons`}
          className="inline-flex min-h-11 items-center text-sm font-medium text-text-secondary hover:text-foreground hover:underline hover:underline-offset-4 focus-visible:rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Manage lessons
        </Link>
      </div>
    </li>
  );
}

function CourseWorkspace({
  courses,
  totalCourses,
}: Pick<TrainerDashboardContentProps, "courses" | "totalCourses">) {
  const recentCourses = getRecentlyUpdatedCourses(courses);

  return (
    <section aria-labelledby="continue-managing-title">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-label font-semibold text-primary">Your course workspace</p>
          <h2
            id="continue-managing-title"
            className="mt-1 text-h2 font-semibold tracking-tight text-foreground"
          >
            Continue managing
          </h2>
          {recentCourses.length > 0 ? (
            <p className="mt-2 text-sm text-text-secondary">
              A short preview from your course list, sorted by last update.
            </p>
          ) : null}
        </div>
        <dl className="flex items-baseline gap-2 text-sm sm:pb-1">
          <dt className="text-text-secondary">Total courses</dt>
          <dd className="font-display text-2xl font-bold tracking-tight text-foreground">
            {totalCourses}
          </dd>
        </dl>
      </div>

      {recentCourses.length > 0 ? (
        <Card padding="lg">
          <ul className="divide-y divide-border">
            {recentCourses.map((course) => (
              <CoursePreview key={course.id} course={course} />
            ))}
          </ul>
        </Card>
      ) : (
        <Card padding="lg">
          <h3 className="text-h3 font-semibold text-foreground">No courses to show yet</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">
            Your course details will appear here once they are available. Use Create Course above to get started.
          </p>
        </Card>
      )}
    </section>
  );
}

function PayoutAttention({
  payouts,
  loading,
  error,
  onRetry,
}: {
  payouts: TrainerPayout[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <Alert variant="error" title="Payout attention could not be checked">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>We couldn&apos;t check for payouts that need your confirmation.</p>
          <Button variant="outline" loading={loading} onClick={onRetry}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="flex items-center gap-3 text-sm text-text-secondary">
        <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-accent" />
        Checking for payouts that need your confirmation.
      </div>
    );
  }

  const payout = getAwaitingConfirmationPayout(payouts);
  if (!payout) return null;

  return (
    <Card padding="md" className="border-s-4 border-s-accent">
      <p className="text-label font-semibold text-primary">Action needed</p>
      <h2 className="mt-2 text-h3 font-semibold text-foreground">Confirm payout receipt</h2>
      <p className="mt-2 text-sm leading-6 text-text-secondary">
        A transfer sent on {formatDate(payout.paidAt)} is awaiting your confirmation.
      </p>
      <p className="mt-2 break-words text-xs text-text-secondary">
        Reference: {payout.transferReference}
      </p>
      <Link
        href="/trainer/payments"
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline hover:underline-offset-4 focus-visible:rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Review this payout
      </Link>
    </Card>
  );
}

export function TrainerDashboardContent({
  courses,
  totalCourses,
  payouts,
  payoutLoading,
  payoutError,
  onRetryPayouts,
}: TrainerDashboardContentProps) {
  return (
    <div className="space-y-7">
      <PayoutAttention
        payouts={payouts}
        loading={payoutLoading}
        error={payoutError}
        onRetry={onRetryPayouts}
      />
      <CourseWorkspace courses={courses} totalCourses={totalCourses} />
    </div>
  );
}

function SkeletonLine({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-surface-muted ${className}`} />;
}

export function TrainerDashboardSkeleton() {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Loading Trainer course workspace"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SkeletonLine className="h-4 w-36" />
          <SkeletonLine className="mt-3 h-9 w-64 max-w-full" />
          <SkeletonLine className="mt-3 h-4 w-80 max-w-full" />
        </div>
        <SkeletonLine className="h-7 w-32" />
      </div>
      <Card padding="lg">
        <div className="divide-y divide-border">
          {[0, 1, 2].map((item) => (
            <div key={item} className="py-5 first:pt-0 last:pb-0">
              <SkeletonLine className="h-6 w-3/5 max-w-full" />
              <SkeletonLine className="mt-3 h-4 w-2/5 max-w-full" />
              <SkeletonLine className="mt-4 h-6 w-56 max-w-full" />
            </div>
          ))}
        </div>
      </Card>
    </section>
  );
}
