export type EnrollmentUser = {
  id: string;
  name: string;
  email: string;
};

export type EnrollmentCourseCategory = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type EnrollmentCourseTrainer = {
  id: string;
  name: string;
  email: string;
};

export type EnrollmentCourse = {
  id: string;
  title: string;
  description: string | null;
  price: number | string;
  isPublished: boolean;
  categoryId: string;
  trainerId: string;
  createdAt: string;
  updatedAt: string;
  category: EnrollmentCourseCategory;
  trainer: EnrollmentCourseTrainer;
};

export type Enrollment = {
  id: string;
  userId: string;
  courseId: string;
  status: "PENDING_PAYMENT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  enrolledAt: string;
  completedAt: string | null;
  user: EnrollmentUser;
  course: EnrollmentCourse;
};

export type EnrollmentsResponse = {
  enrollments: Enrollment[];
};

export type EnrollmentResponse = {
  enrollment: Enrollment;
};
