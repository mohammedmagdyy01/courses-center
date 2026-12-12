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
  activeTrainers: number;
  activeLearners: number;
  totalRevenue: number | null;
  pendingPayments: number | null;
};

export type AdminPayments = {
  payments: Payment[];
};
