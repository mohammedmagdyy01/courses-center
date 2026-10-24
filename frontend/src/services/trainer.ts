import { apiFetch } from "@/lib/api";
import { TrainerCourse, TrainerEnrollment, TrainerPayment, TrainerStats } from "@/types/trainer";
import { TrainerLesson } from "@/types/trainer";
import { formatEgp } from "@/lib/currency";

export type TrainerCategory = {
  id: string;
  name: string;
};

export async function getTrainerCategories(): Promise<TrainerCategory[]> {
  const { categories } = await apiFetch<{ categories: TrainerCategory[] }>("/categories");
  return categories;
}

/**
 * Get all courses created by the trainer
 */
export async function getTrainerCourses(): Promise<TrainerCourse[]> {
  const { courses } = await apiFetch<{ courses: TrainerCourse[] }>("/courses");
  return courses;
}

/**
 * Get single course by ID
 */
export async function getTrainerCourse(courseId: string): Promise<TrainerCourse> {
  const { course } = await apiFetch<{ course: TrainerCourse }>(`/courses/${courseId}`);
  return course;
}

/**
 * Create new course
 */
export async function createCourse(data: {
  title: string;
  description?: string;
  price: number;
  discountPercent?: number;
  categoryId: string;
  isPublished?: boolean;
}): Promise<TrainerCourse> {
  const { course } = await apiFetch<{ course: TrainerCourse }>("/courses", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return course;
}

/**
 * Update course
 */
export async function updateCourse(
  courseId: string,
  data: {
    title?: string;
    description?: string | null;
    price?: number;
    discountPercent?: number;
    categoryId?: string;
    isPublished?: boolean;
  }
) {
  const { course } = await apiFetch<{ course: TrainerCourse }>(`/courses/${courseId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  return course;
}

/**
 * Delete course
 */
export async function deleteCourse(courseId: string): Promise<void> {
  await apiFetch(`/courses/${courseId}`, { method: "DELETE" });
}

export async function getTrainerLessons(courseId: string): Promise<TrainerLesson[]> {
  const { lessons } = await apiFetch<{ lessons: TrainerLesson[] }>(`/progress/lessons/course/${courseId}`);
  return lessons;
}

export async function createTrainerLesson(data: {
  courseId: string;
  title: string;
  description?: string;
  position: number;
  isPublished?: boolean;
}): Promise<TrainerLesson> {
  const { lesson } = await apiFetch<{ lesson: TrainerLesson }>("/progress/lessons", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return lesson;
}

export async function updateTrainerLesson(
  lessonId: string,
  data: Partial<Pick<TrainerLesson, "title" | "description" | "position" | "isPublished">>,
): Promise<TrainerLesson> {
  const { lesson } = await apiFetch<{ lesson: TrainerLesson }>(`/progress/lessons/${lessonId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  return lesson;
}

export async function deleteTrainerLesson(lessonId: string): Promise<void> {
  await apiFetch(`/progress/lessons/${lessonId}`, { method: "DELETE" });
}

export async function uploadLessonVideo(lessonId: string, video: File): Promise<TrainerLesson> {
  const formData = new FormData();
  formData.append("video", video);

  const { lesson } = await apiFetch<{ lesson: TrainerLesson }>(`/progress/lessons/${lessonId}/video`, {
    method: "POST",
    body: formData,
  });
  return lesson;
}

/**
 * Get all enrollments for trainer's courses
 */
export async function getTrainerEnrollments(): Promise<TrainerEnrollment[]> {
  const { enrollments } = await apiFetch<{ enrollments: TrainerEnrollment[] }>("/enrollments");
  return enrollments;
}

/**
 * Get single enrollment
 */
export async function getTrainerEnrollment(enrollmentId: string): Promise<TrainerEnrollment> {
  const { enrollment } = await apiFetch<{ enrollment: TrainerEnrollment }>(`/enrollments/${enrollmentId}`);
  return enrollment;
}

/**
 * Get payments for trainer's course enrollments
 */
export async function getTrainerPayments(): Promise<TrainerPayment[]> {
  const { payments } = await apiFetch<{ payments: TrainerPayment[] }>("/payments");
  return payments;
}

/**
 * Get single payment
 */
export async function getTrainerPayment(paymentId: string): Promise<TrainerPayment> {
  const { payment } = await apiFetch<{ payment: TrainerPayment }>(`/payments/${paymentId}`);
  return payment;
}

/**
 * Review payment (VERIFY or REJECT)
 */
export async function reviewPayment(
  paymentId: string,
  data: {
    status: "VERIFIED" | "REJECTED";
    rejectionReason?: string;
  }
): Promise<TrainerPayment> {
  const { payment } = await apiFetch<{ payment: TrainerPayment }>(`/payments/${paymentId}/review`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  return payment;
}

/**
 * Calculate trainer stats
 */
export async function getTrainerStats(): Promise<TrainerStats> {
  try {
    const courses = await getTrainerCourses();
    const enrollments = await getTrainerEnrollments();
    const payments = await getTrainerPayments();

    const totalStudents = new Set(enrollments.map((e) => e.userId)).size;
    const totalRevenue = payments
      .filter((p) => p.status === "VERIFIED")
      .reduce((sum, p) => sum + Number(p.trainerNetAmount || 0), 0);
    const pendingPayments = payments.filter((p) => p.status === "PENDING").length;

    return {
      totalCourses: courses.length,
      totalStudents,
      totalRevenue,
      pendingPayments,
    };
  } catch {
    return {
      totalCourses: 0,
      totalStudents: 0,
      totalRevenue: 0,
      pendingPayments: 0,
    };
  }
}

/**
 * Format price for display
 */
export function formatPrice(price: number | { _d?: number }): string {
  if (typeof price === "object" && typeof price._d === "number") {
    return formatEgp(price._d / 100);
  }
  return formatEgp(Number(price));
}

/**
 * Get course image/color
 */
export function getTrainerCourseImage(courseId: string): string {
  const colors = [
    "from-red-400 to-pink-400",
    "from-blue-400 to-cyan-400",
    "from-green-400 to-emerald-400",
    "from-purple-400 to-violet-400",
    "from-yellow-400 to-amber-400",
  ];
  const hash = courseId.charCodeAt(0) + courseId.charCodeAt(courseId.length - 1);
  return colors[hash % colors.length];
}

/**
 * Get enrollment status label
 */
export function getEnrollmentStatusLabel(status: string): string {
  const labels: { [key: string]: string } = {
    PENDING_PAYMENT: "Awaiting Payment",
    ACTIVE: "Active",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return labels[status] || status;
}

/**
 * Get enrollment status color
 */
export function getEnrollmentStatusColor(
  status: string
): "slate" | "amber" | "green" | "blue" | "red" {
  const colors: { [key: string]: "slate" | "amber" | "green" | "blue" | "red" } = {
    PENDING_PAYMENT: "amber",
    ACTIVE: "green",
    COMPLETED: "blue",
    CANCELLED: "red",
  };
  return colors[status] || "slate";
}

/**
 * Get payment status label
 */
export function getPaymentStatusLabel(status: string): string {
  const labels: { [key: string]: string } = {
    PENDING: "Pending Review",
    VERIFIED: "Approved",
    REJECTED: "Rejected",
  };
  return labels[status] || status;
}

/**
 * Get payment status color
 */
export function getPaymentStatusColor(status: string): "slate" | "amber" | "green" | "red" {
  const colors: { [key: string]: "slate" | "amber" | "green" | "red" } = {
    PENDING: "amber",
    VERIFIED: "green",
    REJECTED: "red",
  };
  return colors[status] || "slate";
}
