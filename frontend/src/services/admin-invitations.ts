import { apiFetch } from "@/lib/api";
import { PublicUser } from "@/types/auth";

export async function acceptAdminInvitation(payload: { token: string; name: string; password: string }) {
  const { user } = await apiFetch<{ user: PublicUser }>("/admin-invitations/accept", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return user;
}
