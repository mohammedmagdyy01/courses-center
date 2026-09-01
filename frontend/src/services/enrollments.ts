import { apiFetch } from "@/lib/api";
import { EnrollmentsResponse } from "@/types/enrollment";

export async function getEnrollments() {
  const response = await apiFetch<EnrollmentsResponse>("/enrollments");
  return response.enrollments;
}

export async function createEnrollment(courseId: string) {
  return apiFetch<{ enrollment: { id: string } }>("/enrollments", {
    method: "POST",
    body: JSON.stringify({ courseId }),
  });
}

export function getEnrollmentStatusLabel(status: string) {
  const map: Record<string, string> = {
    PENDING_PAYMENT: "Pending payment",
    ACTIVE: "Active",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  return map[status] ?? status;
}
