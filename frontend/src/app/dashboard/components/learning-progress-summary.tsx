import { Alert, Card, EmptyState, LoadingState } from "@/components/ui";
import { calculateProgressPercentage } from "@/services/progress";
import type { ProgressItem } from "@/types/progress";

type LearningProgressSummaryProps = {
  progress: ProgressItem[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
};

export function LearningProgressSummary({
  progress,
  loading,
  error,
  onRetry,
}: LearningProgressSummaryProps) {
  const accessibleEnrollments = progress?.filter(
    (item) => item.status === "ACTIVE" || item.status === "COMPLETED",
  ) ?? [];
  const totalLessons = accessibleEnrollments.reduce((total, item) => total + item.course.lessons.length, 0);
  const completedLessons = accessibleEnrollments.reduce((total, item) => {
    const completedIds = new Set(
      item.progress
        .filter((lessonProgress) => lessonProgress.completedAt)
        .map((lessonProgress) => lessonProgress.lessonId),
    );
    return total + item.course.lessons.filter((lesson) => completedIds.has(lesson.id)).length;
  }, 0);
  const percentage = calculateProgressPercentage(totalLessons, completedLessons);

  return (
    <section aria-labelledby="learning-progress-title">
      <div className="mb-4">
        <p className="text-label font-semibold text-primary">A measured view</p>
        <h2 id="learning-progress-title" className="mt-1 text-h3 font-semibold text-foreground">
          Learning progress
        </h2>
      </div>

      <Card padding="lg" className="min-h-52">
        {loading ? (
          <LoadingState label="Loading progress..." />
        ) : error ? (
          <Alert variant="error" title="Progress could not be loaded">
            <p>{error}</p>
            <button type="button" onClick={onRetry} className="mt-3 font-semibold underline underline-offset-4">
              Try again
            </button>
          </Alert>
        ) : totalLessons === 0 ? (
          <EmptyState
            title="Progress will appear here"
            description="Lesson progress is available once an active or completed course has published lessons."
            className="border-0 px-0 py-2"
          />
        ) : (
          <>
            <p className="text-sm text-text-secondary">Across your active and completed courses</p>
            <p className="mt-3 font-display text-4xl font-bold tracking-tight text-foreground">
              {completedLessons}
              <span className="ml-2 text-base font-medium text-text-secondary">of {totalLessons} lessons complete</span>
            </p>
            <div
              role="progressbar"
              aria-label="Overall lesson progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
              className="mt-5 h-2 overflow-hidden rounded-full bg-surface-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-normal"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <p className="mt-2 text-right text-sm font-semibold text-primary">{percentage}%</p>
          </>
        )}
      </Card>
    </section>
  );
}
