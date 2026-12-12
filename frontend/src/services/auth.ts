import { apiFetch } from "@/lib/api";
import { AuthResponse, LoginPayload, PublicUser, RegisterPayload } from "@/types/auth";

export const AUTH_STATE_CHANGED_EVENT = "courses-center:auth-state-changed";

function publishAuthState(user: PublicUser | null) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<PublicUser | null>(AUTH_STATE_CHANGED_EVENT, { detail: user }));
  }
}

export async function registerUser(payload: RegisterPayload) {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function verifyEmail(email: string, code: string) {
  const response = await apiFetch<{ user: PublicUser }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
  publishAuthState(response.user);
  return response;
}

export async function resendEmailVerification(email: string) {
  return apiFetch<{ message: string }>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function loginUser(payload: LoginPayload): Promise<{ user: PublicUser }> {
  const response = await apiFetch<{ user: PublicUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  publishAuthState(response.user);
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
  publishAuthState(response.user);
  return response.user;
}

export async function logoutUser() {
  await apiFetch<void>("/auth/logout", { method: "POST" });
  publishAuthState(null);
}
