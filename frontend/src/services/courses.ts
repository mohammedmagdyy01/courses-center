import { apiFetch } from "@/lib/api";
import { formatEgp } from "@/lib/currency";
import { Course, CoursesResponse, CourseResponse } from "@/types/course";

export async function getCourses(params: { page?: number; pageSize?: number; search?: string } = {}) {
  const query = new URLSearchParams({ page: String(params.page ?? 1), pageSize: String(params.pageSize ?? 12), search: params.search ?? "" });
  const response = await apiFetch<CoursesResponse & { pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(`/courses?${query}`);
  return response;
}

export async function getCourseById(id: string) {
  const response = await apiFetch<CourseResponse>(`/courses/${id}`);
  return response.course;
}

export async function enrollCourse(courseId: string) {
  return apiFetch<{ enrollment: { id: string } }>("/enrollments", {
    method: "POST",
    body: JSON.stringify({ courseId }),
  });
}

export function formatPrice(value: number | string) {
  return formatEgp(value);
}

export function getCourseImage(index: number) {
  const palette = [
    "from-cyan-500 to-blue-600",
    "from-violet-500 to-purple-700",
    "from-emerald-500 to-teal-700",
    "from-amber-500 to-orange-600",
  ];

  return palette[index % palette.length];
}

export async function getPublicCourses() {
  const response = await getCourses();
  return response.courses.filter((course) => course.isPublished);
}

export function getCourseSummary(course: Course) {
  return course.description ? course.description.slice(0, 120) : "No description available yet.";
}
