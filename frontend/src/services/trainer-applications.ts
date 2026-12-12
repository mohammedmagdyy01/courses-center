import { apiFetch, apiUpload } from "@/lib/api";
import { TrainerApplication, TrainerApplicationProfile, TrainerApplicationStatus } from "@/types/trainer-application";

export async function getMyTrainerApplication() {
  const { application } = await apiFetch<{ application: TrainerApplication | null }>("/trainer-applications/mine");
  return application;
}

export async function createTrainerApplicationDraft(payload: TrainerApplicationProfile = {}) {
  const { application } = await apiFetch<{ application: TrainerApplication }>("/trainer-applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return application;
}

export async function updateTrainerApplication(
  applicationId: string,
  expectedRevision: number,
  payload: TrainerApplicationProfile,
) {
  const { application } = await apiFetch<{ application: TrainerApplication }>(`/trainer-applications/${applicationId}`, {
    method: "PATCH",
    body: JSON.stringify({ ...payload, expectedRevision }),
  });
  return application;
}

export async function submitTrainerApplication(applicationId: string, expectedRevision: number) {
  const { application } = await apiFetch<{ application: TrainerApplication }>(
    `/trainer-applications/${applicationId}/submit`,
    { method: "POST", body: JSON.stringify({ expectedRevision }) },
  );
  return application;
}

export async function uploadTrainerApplicationDemo(
  applicationId: string,
  expectedRevision: number,
  video: File,
  onProgress: (progress: number) => void,
) {
  const formData = new FormData();
  formData.append("video", video);
  formData.append("expectedRevision", String(expectedRevision));
  const { application } = await apiUpload<{ application: TrainerApplication }>(
    `/trainer-applications/${applicationId}/teaching-demo`,
    formData,
    onProgress,
  );
  return application;
}

export async function getTrainerApplicationDemoPlayback(applicationId: string) {
  return apiFetch<{ url: string; expiresInSeconds: number }>(
    `/trainer-applications/${applicationId}/teaching-demo`,
  );
}

export async function getTrainerApplications(
  status: TrainerApplicationStatus | "ALL" = "PENDING",
  page = 1,
  pageSize = 20,
) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status !== "ALL") query.set("status", status);
  return apiFetch<{
    applications: TrainerApplication[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  }>(`/trainer-applications?${query}`);
}

export async function reviewTrainerApplication(
  applicationId: string,
  payload: { status: "APPROVED" | "REJECTED"; reviewNote?: string; expectedRevision: number },
) {
  const { application } = await apiFetch<{ application: TrainerApplication }>(
    `/trainer-applications/${applicationId}/review`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return application;
}
