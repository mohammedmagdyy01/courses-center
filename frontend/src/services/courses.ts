import { apiFetch } from "@/lib/api";
import { Course, CoursesResponse, CourseResponse } from "@/types/course";

export async function getCourses() {
  const response = await apiFetch<CoursesResponse>("/courses");
  return response.courses;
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
  const numericValue = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(Number.isFinite(numericValue) ? numericValue : 0);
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
  const courses = await getCourses();
  return courses.filter((course) => course.isPublished);
}

export function getCourseSummary(course: Course) {
  return course.description ? course.description.slice(0, 120) : "No description available yet.";
}
