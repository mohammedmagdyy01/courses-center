export type CourseCategory = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type CourseTrainer = {
  id: string;
  name: string;
  email: string;
};

export type Course = {
  id: string;
  title: string;
  description: string | null;
  price: number | string;
  isPublished: boolean;
  categoryId: string;
  trainerId: string;
  createdAt: string;
  updatedAt: string;
  category: CourseCategory;
  trainer: CourseTrainer;
};

export type CoursesResponse = {
  courses: Course[];
};

export type CourseResponse = {
  course: Course;
};
