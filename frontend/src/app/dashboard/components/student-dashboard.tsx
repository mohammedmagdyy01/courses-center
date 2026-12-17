import Link from "next/link";
import { Badge, Card, PageContainer, PageHeader } from "@/components/ui";
import { calculateProgressPercentage } from "@/services/progress";
import type { PublicUser } from "@/types/auth";
import type { Enrollment } from "@/types/enrollment";
import type { Notification } from "@/types/notification";
import type { ProgressItem } from "@/types/progress";
import { ContinueLearningFeature, type ContinueLearningCandidate } from "./continue-learning-feature";
import { LearningProgressSummary } from "./learning-progress-summary";
import { MyLearning } from "./my-learning";
import { PaymentAttention } from "./payment-attention";
import { RecentNotifications } from "./recent-notifications";

type StudentDashboardProps = {
  user: PublicUser;
  enrollments: { data: Enrollment[] | null; loading: boolean; error: string | null };
  progress: { data: ProgressItem[] | null; loading: boolean; error: string | null };
  notifications: { data: Notification[] | null; loading: boolean; error: string | null };
  retryEnrollments: () => void;
  retryProgress: () => void;
  retryNotifications: () => void;
};

function findContinueCandidate(
  enrollments: Enrollment[] | null,
  progress: ProgressItem[] | null,
): ContinueLearningCandidate | null {
  if (!enrollments || !progress) return null;

  const progressByEnrollment = new Map(progress.map((item) => [item.id, item]));
  for (const enrollment of enrollments) {
    if (enrollment.status !== "ACTIVE") continue;

    const enrollmentProgress = progressByEnrollment.get(enrollment.id);
    if (!enrollmentProgress || enrollmentProgress.status !== "ACTIVE") continue;

    const completedLessonIds = new Set(
      enrollmentProgress.progress
        .filter((item) => item.completedAt)
        .map((item) => item.lessonId),
    );
    const lessons = [...enrollment.course.lessons].sort((a, b) => a.position - b.position);
    const nextIncompleteLesson = lessons.find((lesson) => !completedLessonIds.has(lesson.id));

    if (!nextIncompleteLesson?.contentUrl) continue;

    const completedLessons = lessons.filter((lesson) => completedLessonIds.has(lesson.id)).length;
    return {
      enrollment,
      lesson: nextIncompleteLesson,
      completedLessons,
      totalLessons: lessons.length,
      percentage: calculateProgressPercentage(lessons.length, completedLessons),
    };
  }

  return null;
}

export function StudentDashboard({
  user,
  enrollments,
  progress,
  notifications,
  retryEnrollments,
  retryProgress,
  retryNotifications,
}: StudentDashboardProps) {
  const continueError = enrollments.error || progress.error;
  const continueRetry = () => {
    if (enrollments.error) retryEnrollments();
    if (progress.error) retryProgress();
  };
  const candidate = !continueError && !enrollments.loading && !progress.loading
    ? findContinueCandidate(enrollments.data, progress.data)
    : null;

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Your learning space"
          title={`Welcome, ${user.name}`}
          description="Your courses, progress, and the next lesson available to you."
          className="mb-7 sm:mb-8"
        />

        <div className="space-y-7">
          <PaymentAttention
            enrollments={enrollments.data}
            loading={enrollments.loading}
            error={enrollments.error}
            onRetry={retryEnrollments}
          />

          <div className="grid gap-7 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ContinueLearningFeature
                candidate={candidate}
                loading={enrollments.loading || progress.loading}
                error={continueError}
                onRetry={continueRetry}
              />
            </div>
            <div className="lg:col-span-4">
              <LearningProgressSummary
                progress={progress.data}
                loading={progress.loading}
                error={progress.error}
                onRetry={retryProgress}
              />
            </div>
            <div className="lg:col-span-8">
              <MyLearning
                enrollments={enrollments.data}
                enrollmentsLoading={enrollments.loading}
                enrollmentsError={enrollments.error}
                progress={progress.data}
                progressLoading={progress.loading}
                progressError={progress.error}
                onRetryEnrollments={retryEnrollments}
              />
            </div>
            <div className="lg:col-span-4">
              <RecentNotifications
                notifications={notifications.data}
                loading={notifications.loading}
                error={notifications.error}
                onRetry={retryNotifications}
              />
            </div>
          </div>

          <Card padding="md" muted className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Badge variant="accent">Share what you know</Badge>
              <p className="mt-2 font-semibold text-foreground">Interested in teaching on Courses Center?</p>
              <p className="mt-1 text-sm text-text-secondary">Tell us about your teaching experience and interests.</p>
            </div>
            <Link
              href="/trainer-application"
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-control border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Apply to become a trainer
            </Link>
          </Card>
        </div>
      </PageContainer>
    </main>
  );
}
