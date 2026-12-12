export type TrainerApplicationStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";

export type TrainerApplicationEducation = {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string | null;
  graduationYear: number | null;
  description: string | null;
  sortOrder: number;
};

export type TrainerApplicationWorkExperience = {
  id: string;
  company: string;
  position: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  sortOrder: number;
};

export type TrainerApplicationPortfolio = {
  id: string;
  title: string;
  description: string | null;
  projectUrl: string;
  sortOrder: number;
};

export type TrainerApplicationProfile = {
  motivation?: string;
  experience?: string | null;
  professionalBio?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  websiteUrl?: string | null;
  teachingExperienceDuration?: string | null;
  teachingExperienceDescription?: string | null;
  expertise?: string[];
  education?: Array<Omit<TrainerApplicationEducation, "id" | "sortOrder">>;
  workExperience?: Array<Omit<TrainerApplicationWorkExperience, "id" | "sortOrder">>;
  portfolio?: Array<Omit<TrainerApplicationPortfolio, "id" | "sortOrder">>;
};

export type TrainerApplication = {
  id: string;
  userId: string;
  motivation: string;
  experience: string | null;
  professionalBio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  teachingExperienceDuration: string | null;
  teachingExperienceDescription: string | null;
  expertise: string[];
  education: TrainerApplicationEducation[];
  workExperience: TrainerApplicationWorkExperience[];
  portfolio: TrainerApplicationPortfolio[];
  teachingDemo: {
    bytes: number | null;
    format: string | null;
    durationSeconds: number | null;
    uploadedAt: string;
  } | null;
  revision: number;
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
