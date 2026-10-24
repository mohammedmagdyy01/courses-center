import { apiFetch } from "@/lib/api";
import { TrainerApplication } from "@/types/trainer-application";

export async function getMyTrainerApplication() {
  const { application } = await apiFetch<{ application: TrainerApplication | null }>("/trainer-applications/mine");
  return application;
}

export async function submitTrainerApplication(payload: { motivation: string; experience?: string }) {
  const { application } = await apiFetch<{ application: TrainerApplication }>("/trainer-applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return application;
}

export async function getTrainerApplications(status = "PENDING") {
  const query = new URLSearchParams({ status });
  const { applications } = await apiFetch<{ applications: TrainerApplication[] }>(`/trainer-applications?${query}`);
  return applications;
}

export async function reviewTrainerApplication(
  applicationId: string,
  payload: { status: "APPROVED" | "REJECTED"; reviewNote?: string },
) {
  const { application } = await apiFetch<{ application: TrainerApplication }>(
    `/trainer-applications/${applicationId}/review`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return application;
}
