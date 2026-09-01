import { apiFetch } from "@/lib/api";
import { TrainerCourse, TrainerEnrollment, TrainerPayment, TrainerStats } from "@/types/trainer";
import { Course } from "@/types/course";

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
      .reduce((sum, p) => sum + (typeof p.amount === "number" ? p.amount : 0), 0);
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
export function formatPrice(price: number | { _d?: number; [key: string]: any }): string {
  if (typeof price === "object" && price._d) {
    return `$${(price._d / 100).toFixed(2)}`;
  }
  return `$${Number(price).toFixed(2)}`;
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
