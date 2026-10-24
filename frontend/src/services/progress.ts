import { apiFetch } from "@/lib/api";
import { UserProgressResponse } from "@/types/progress";

export async function getProgress() {
  const response = await apiFetch<UserProgressResponse>("/progress/me");
  return response.progress;
}

export async function updateLessonProgress(lessonId: string, completed: boolean, watchedSeconds?: number) {
  const response = await apiFetch<{
    progress: {
      id: string;
      enrollmentId: string;
      lessonId: string;
      completedAt: string | null;
    };
  }>(`/progress/lessons/${lessonId}/complete`, {
    method: "PATCH",
    body: JSON.stringify({ completed, watchedSeconds }),
  });
  return response.progress;
}

export function calculateProgressPercentage(
  lessonCount: number,
  completedCount: number,
): number {
  if (lessonCount === 0) return 0;
  return Math.round((completedCount / lessonCount) * 100);
}

export function getStatusColor(
  status: "PENDING_PAYMENT" | "ACTIVE" | "COMPLETED" | "CANCELLED",
) {
  const colors: Record<typeof status, string> = {
    PENDING_PAYMENT: "bg-amber-100 text-amber-700",
    ACTIVE: "bg-emerald-100 text-emerald-700",
    COMPLETED: "bg-cyan-100 text-cyan-700",
    CANCELLED: "bg-slate-100 text-slate-700",
  };

  return colors[status];
}
