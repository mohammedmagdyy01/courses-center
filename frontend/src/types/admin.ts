import { PublicUser } from "./auth";
import { Payment } from "./payment";

export type AdminUser = PublicUser;

export type AdminCategory = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    courses: number;
  };
};

export type AdminStats = {
  totalUsers: number;
  totalTrainers: number;
  totalStudents: number;
  totalRevenue: number;
  pendingPayments: number;
};

export type AdminPayments = {
  payments: Payment[];
};
