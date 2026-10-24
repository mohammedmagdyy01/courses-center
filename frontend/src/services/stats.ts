import { apiFetch } from "@/lib/api";

export type PlatformStats = {
  learners: number;
  courses: number;
  trainers: number;
  approvalHours: number | null;
};

export function getPlatformStats() {
  return apiFetch<PlatformStats>("/stats");
}