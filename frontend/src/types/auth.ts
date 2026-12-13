export type UserRole = "ADMIN" | "TRAINER" | "USER";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = {
  user?: PublicUser;
  email?: string;
  emailVerificationRequired?: boolean;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};
