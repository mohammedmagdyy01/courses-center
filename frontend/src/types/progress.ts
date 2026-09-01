export type ProgressLesson = {
  id: string;
  title: string;
  position: number;
};

export type ProgressEnrollmentCourse = {
  id: string;
  title: string;
};

export type ProgressItem = {
  id: string;
  userId: string;
  courseId: string;
  status: "PENDING_PAYMENT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  enrolledAt: string;
  completedAt: string | null;
  course: ProgressEnrollmentCourse;
  progress: Array<{
    id: string;
    enrollmentId: string;
    lessonId: string;
    completedAt: string | null;
    lesson: ProgressLesson;
  }>;
};

export type UserProgressResponse = {
  progress: ProgressItem[];
};
