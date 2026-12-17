import Link from "next/link";
import { Alert, Badge, Card, EmptyState, LoadingState } from "@/components/ui";
import type { Enrollment } from "@/types/enrollment";

export type ContinueLearningCandidate = {
  enrollment: Enrollment;
  lesson: Enrollment["course"]["lessons"][number];
  completedLessons: number;
  totalLessons: number;
  percentage: number;
};

type ContinueLearningFeatureProps = {
  candidate: ContinueLearningCandidate | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
};

export function ContinueLearningFeature({
  candidate,
  loading,
  error,
  onRetry,
}: ContinueLearningFeatureProps) {
  return (
    <section aria-labelledby="continue-learning-title">
      <div className="mb-4">
        <p className="text-label font-semibold text-primary">Your next available lesson</p>
        <h2 id="continue-learning-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
          Continue learning
        </h2>
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState label="Finding an available lesson..." />
        </Card>
      ) : error ? (
        <Alert variant="error" title="Learning activity unavailable">
          <p>{error}</p>
          <button type="button" onClick={onRetry} className="mt-3 font-semibold underline underline-offset-4">
            Try again
          </button>
        </Alert>
      ) : !candidate ? (
        <EmptyState
          title="Ready for your next course?"
          description="There isn’t an available next lesson in your active courses right now."
          action={
            <Link
              href="/courses"
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Browse courses
            </Link>
          }
          className="h-full"
        />
      ) : (
        <Card padding="none" className="h-full overflow-hidden">
          <div className="grid h-full lg:grid-cols-[minmax(0,1.2fr)_minmax(15rem,0.8fr)]">
            <div className="flex flex-col items-start p-6 sm:p-8">
              <Badge variant="primary">{candidate.enrollment.course.category.name}</Badge>
              <h3 className="mt-5 text-h2 font-semibold tracking-tight text-foreground">
                {candidate.enrollment.course.title}
              </h3>
              <p className="mt-2 text-sm text-text-secondary">
                With {candidate.enrollment.course.trainer.name}
              </p>

              <div className="mt-7 w-full max-w-md">
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-text-secondary">Course progress</span>
                  <span className="font-semibold text-foreground">
                    {candidate.completedLessons} of {candidate.totalLessons} lessons
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${candidate.enrollment.course.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={candidate.percentage}
                  className="h-2 overflow-hidden rounded-full bg-surface-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-normal"
                    style={{ width: `${candidate.percentage}%` }}
                  />
                </div>
              </div>

              <Link
                href={`/learn/${candidate.enrollment.id}/${candidate.lesson.id}`}
                className="mt-7 inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Continue learning
              </Link>
            </div>

            <div className="flex min-h-56 flex-col justify-between bg-primary-hover p-6 text-white sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">Up next</p>
              <div className="mt-8">
                <p className="text-sm text-white/75">Lesson {candidate.lesson.position}</p>
                <p className="mt-2 text-h3 font-semibold leading-snug">{candidate.lesson.title}</p>
              </div>
              <p className="mt-8 text-sm text-white/75">Available in your active enrollment</p>
            </div>
          </div>
        </Card>
      )}
    </section>
  );
}
