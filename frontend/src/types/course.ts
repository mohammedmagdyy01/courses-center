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
  originalPrice: number | string | null;
  price: number | string;
  discountPercent: number;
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
  pagination?: { page: number; pageSize: number; total: number; totalPages: number };
};

export type CourseResponse = {
  course: Course;
};
