import { Course } from "./course";
import { Enrollment } from "./enrollment";
import { Payment } from "./payment";
import { PublicUser } from "./auth";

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
  amount?: number;
  transactionRef: string;
  proofUrl?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  enrollment?: TrainerEnrollment;
}

export interface TrainerStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  pendingPayments: number;
}
