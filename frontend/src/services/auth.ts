import { apiFetch, clearAccessToken, setAccessToken } from "@/lib/api";
import { AuthResponse, LoginPayload, PublicUser, RegisterPayload } from "@/types/auth";

export async function registerUser(payload: RegisterPayload) {
  const response = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  setAccessToken(response.accessToken);
  return response;
}

export async function loginUser(payload: LoginPayload) {
  const response = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  setAccessToken(response.accessToken);
  return response;
}

export async function getCurrentUser() {
  const response = await apiFetch<{ user: PublicUser }>("/auth/me");
  return response.user;
}

export async function logoutUser() {
  try {
    await apiFetch<void>("/auth/logout", { method: "POST" });
  } finally {
    clearAccessToken();
  }
}
