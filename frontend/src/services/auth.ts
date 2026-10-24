import { apiFetch } from "@/lib/api";
import { AuthResponse, LoginPayload, PublicUser, RegisterPayload } from "@/types/auth";

export async function registerUser(payload: RegisterPayload) {
  const response = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return response;
}

export async function verifyEmail(email: string, code: string) {
  const response = await apiFetch<{ user: PublicUser }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
  return response;
}

export async function loginUser(payload: LoginPayload) {
  const response = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return response;
}

export async function requestPasswordReset(email: string) {
  return apiFetch<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token: string, newPassword: string) {
  return apiFetch<{ user: PublicUser }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });
}

export async function getCurrentUser() {
  const response = await apiFetch<{ user: PublicUser }>("/auth/me");
  return response.user;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const response = await apiFetch<{ user: PublicUser }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return response.user;
}

export async function logoutUser() {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}
