export type TrainerApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export type TrainerApplication = {
  id: string;
  userId: string;
  motivation: string;
  experience: string | null;
  status: TrainerApplicationStatus;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewedById: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    emailVerified: boolean;
    isActive: boolean;
  };
  reviewedBy: { id: string; name: string } | null;
};
