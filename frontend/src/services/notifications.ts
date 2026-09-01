import { apiFetch } from "@/lib/api";
import { NotificationsResponse, Notification } from "@/types/notification";

export async function getNotifications() {
  const response = await apiFetch<NotificationsResponse>("/notifications");
  return response.notifications;
}

export async function markNotificationRead(id: string) {
  return apiFetch<void>(`/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead() {
  return apiFetch<void>("/notifications/read-all", { method: "PATCH" });
}

export function getNotificationIcon(type: Notification["type"]) {
  const icons: Record<Notification["type"], string> = {
    ENROLLMENT_CREATED: "📝",
    PAYMENT_VERIFIED: "✓",
    PAYMENT_REJECTED: "✕",
    COURSE_COMPLETED: "🎉",
  };

  return icons[type] ?? "📢";
}
