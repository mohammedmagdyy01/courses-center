import { Course } from "./course";

export interface TrainerCourse extends Course {
  enrollmentCount?: number;
  revenueTotal?: number;
}

export interface TrainerEnrollment {
  id: string;
  userId: string;
  courseId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  course?: TrainerCourse;
}

export interface TrainerPayment {
  id: string;
  enrollmentId: string;
  status: string;
  amount?: number | string;
  trainerNetAmount?: number | string;
  transactionRef: string;
  proofUrl?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  enrollment?: TrainerEnrollment;
}

export interface TrainerStats {
  totalCourses: number;
  totalStudents: number | null;
  totalRevenue: number | null;
  pendingPayments: number | null;
}

export interface TrainerLesson {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  contentUrl: string | null;
  position: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  course?: {
    id: string;
    title: string;
    trainerId: string;
  };
}
