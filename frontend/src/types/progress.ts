export type ProgressLesson = {
  id: string;
  title: string;
  position: number;
  contentUrl: string | null;
  videoPublicId?: string | null;
};

export type ProgressEnrollmentCourse = {
  id: string;
  title: string;
  lessons: ProgressLesson[];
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
    watchedSeconds: number;
    lesson: ProgressLesson;
  }>;
};

export type UserProgressResponse = {
  progress: ProgressItem[];
};
