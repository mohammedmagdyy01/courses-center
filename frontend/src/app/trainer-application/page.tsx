"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ChangeEvent, Dispatch, ReactNode, SetStateAction } from "react";
import { getCurrentUser } from "@/services/auth";
import {
  createTrainerApplicationDraft,
  getMyTrainerApplication,
  submitTrainerApplication,
  updateTrainerApplication,
  uploadTrainerApplicationDemo,
} from "@/services/trainer-applications";
import { PublicUser } from "@/types/auth";
import {
  TrainerApplication,
  TrainerApplicationProfile,
} from "@/types/trainer-application";

type EducationForm = {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationYear: string;
  description: string;
};

type WorkForm = {
  company: string;
  position: string;
  description: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
};

type PortfolioForm = {
  title: string;
  description: string;
  projectUrl: string;
};

type ApplicationForm = {
  motivation: string;
  experience: string;
  professionalBio: string;
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
  teachingExperienceDuration: string;
  teachingExperienceDescription: string;
  expertise: string;
  education: EducationForm[];
  workExperience: WorkForm[];
  portfolio: PortfolioForm[];
};

const emptyForm: ApplicationForm = {
  motivation: "",
  experience: "",
  professionalBio: "",
  linkedinUrl: "",
  githubUrl: "",
  websiteUrl: "",
  teachingExperienceDuration: "",
  teachingExperienceDescription: "",
  expertise: "",
  education: [],
  workExperience: [],
  portfolio: [],
};

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15";
const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

export default function TrainerApplicationPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [application, setApplication] = useState<TrainerApplication | null>(null);
  const [rejectedApplication, setRejectedApplication] = useState<TrainerApplication | null>(null);
  const [form, setForm] = useState<ApplicationForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    Promise.all([getCurrentUser(), getMyTrainerApplication()])
      .then(([currentUser, currentApplication]) => {
        setUser(currentUser);
        if (currentApplication?.status === "REJECTED") {
          setRejectedApplication(currentApplication);
          return;
        }
        if (currentApplication) {
          setApplication(currentApplication);
          setForm(toForm(currentApplication));
        }
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Could not load your application");
      })
      .finally(() => setLoading(false));
  }, []);

  function setField<K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validate(submission: boolean): boolean {
    if (submission && form.motivation.trim().length < 30) {
      setError("Motivation must be at least 30 characters before submission.");
      return false;
    }
    if (submission && !application?.teachingDemo) {
      setError("Upload a teaching demo before submitting your application.");
      return false;
    }
    const urls = [form.linkedinUrl, form.githubUrl, form.websiteUrl, ...form.portfolio.map((entry) => entry.projectUrl)];
    for (const value of urls) {
      if (!value.trim()) continue;
      try {
        if (new URL(value).protocol !== "https:") throw new Error();
      } catch {
        setError("Professional and portfolio links must be valid HTTPS URLs.");
        return false;
      }
    }
    for (const entry of form.education) {
      if (!entry.institution.trim() || !entry.degree.trim()) {
        setError("Complete the institution and qualification for each education entry, or remove the empty entry.");
        return false;
      }
      if (entry.graduationYear) {
        const year = Number(entry.graduationYear);
        if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) {
          setError("Enter a valid graduation year.");
          return false;
        }
      }
    }
    for (const entry of form.workExperience) {
      if (!entry.company.trim() || !entry.position.trim() || !entry.startDate) {
        setError("Complete the company, position, and start date for each work entry, or remove the empty entry.");
        return false;
      }
      if (entry.isCurrent && entry.endDate) {
        setError("Current roles cannot have an end date.");
        return false;
      }
      if (!entry.isCurrent && (!entry.endDate || entry.startDate > entry.endDate)) {
        setError("Past roles need an end date on or after the start date.");
        return false;
      }
    }
    if (form.education.length > 10 || form.workExperience.length > 20 || form.portfolio.length > 20) {
      setError("You have reached the maximum number of entries in one of the repeatable sections.");
      return false;
    }
    if (form.expertise.split(/[,\n]/).filter((item) => item.trim()).length > 30) {
      setError("Add no more than 30 expertise entries.");
      return false;
    }
    setError("");
    return true;
  }

  async function saveProfile(): Promise<TrainerApplication> {
    const payload = toProfile(form);
    const saved = application
      ? await updateTrainerApplication(application.id, application.revision, payload)
      : await createTrainerApplicationDraft(payload);
    setApplication(saved);
    return saved;
  }

  async function handleSave() {
    if (!validate(false)) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await saveProfile();
      setSuccess("Draft saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your application");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size === 0 || file.size > 100 * 1024 * 1024) {
      setError("Choose a video file no larger than 100 MB.");
      return;
    }
    if (!["video/mp4", "video/quicktime", "video/webm"].includes(file.type)) {
      setError("Choose an MP4, MOV, or WebM video.");
      return;
    }
    if (!validate(false)) return;

    setUploading(true);
    setUploadProgress(0);
    setError("");
    setSuccess("");
    try {
      const saved = await saveProfile();
      const updated = await uploadTrainerApplicationDemo(
        saved.id,
        saved.revision,
        file,
        setUploadProgress,
      );
      setApplication(updated);
      setSuccess("Teaching demo uploaded successfully.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload the teaching demo");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit() {
    if (!validate(true)) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const saved = await saveProfile();
      if (!saved.teachingDemo) {
        setError("Upload a teaching demo before submitting your application.");
        return;
      }
      const submitted = await submitTrainerApplication(saved.id, saved.revision);
      setApplication(submitted);
      setSuccess("Your application has been submitted for review.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit your application");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">Loading application...</main>;
  }

  const canEdit = application === null || application.status === "DRAFT" || application.status === "PENDING";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-slate-900">Back to dashboard</Link>
        <section className="mt-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">Teach on Courses Center</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {application?.status === "PENDING" ? "Edit trainer application" : "Trainer application"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Share your qualifications, experience, and teaching approach. Applications are reviewed by our Admin team.
          </p>

          {error && <div role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
          {success && <div role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{success}</div>}

          {user?.role !== "USER" ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {user?.role === "TRAINER" ? "Your account is already a trainer account." : "Only student accounts can apply to become trainers."}
            </div>
          ) : application && !canEdit ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              Your application status is <strong>{application.status.toLowerCase()}</strong>. This application can no longer be edited.
            </div>
          ) : (
            <>
              {rejectedApplication && (
                <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                  <p className="font-semibold">Your previous application was not approved.</p>
                  {rejectedApplication.reviewNote && <p className="mt-1">{rejectedApplication.reviewNote}</p>}
                  <p className="mt-2">Start a new application below. Your previous profile has not been copied.</p>
                </div>
              )}
              {application?.status === "PENDING" && (
                <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  This application is under review. You can update your profile, but its status will remain pending.
                </div>
              )}
              <form className="mt-6 space-y-8" onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
                <FormSection number="1" title="Motivation and professional bio">
                  <Field label="Why would you like to teach here?">
                    <textarea value={form.motivation} onChange={(event) => setField("motivation", event.target.value)} maxLength={3000} rows={5} className={inputClass} />
                    <p className="mt-1 text-xs text-slate-500">At least 30 characters are required before final submission.</p>
                  </Field>
                  <Field label="Relevant experience (legacy field)">
                    <textarea value={form.experience} onChange={(event) => setField("experience", event.target.value)} maxLength={3000} rows={3} className={inputClass} />
                  </Field>
                  <Field label="Professional bio">
                    <textarea value={form.professionalBio} onChange={(event) => setField("professionalBio", event.target.value)} maxLength={5000} rows={5} className={inputClass} />
                  </Field>
                </FormSection>

                <FormSection number="2" title="Education">
                  <div className="space-y-4">
                    {form.education.map((entry, index) => (
                      <div key={index} className="rounded-lg border border-slate-200 p-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Institution">
                            <input value={entry.institution} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "education", index, "institution", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Degree or qualification">
                            <input value={entry.degree} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "education", index, "degree", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Field of study">
                            <input value={entry.fieldOfStudy} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "education", index, "fieldOfStudy", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Graduation year">
                            <input type="number" min="1900" max={new Date().getFullYear() + 1} value={entry.graduationYear} onChange={(event) => updateArrayEntry(setForm, "education", index, "graduationYear", event.target.value)} className={inputClass} />
                          </Field>
                          <div className="sm:col-span-2">
                            <Field label="Description">
                              <textarea value={entry.description} maxLength={2000} rows={2} onChange={(event) => updateArrayEntry(setForm, "education", index, "description", event.target.value)} className={inputClass} />
                            </Field>
                          </div>
                        </div>
                        <RemoveButton onClick={() => setField("education", form.education.filter((_, itemIndex) => itemIndex !== index))} />
                      </div>
                    ))}
                  </div>
                  <AddButton disabled={form.education.length >= 10} onClick={() => setField("education", [...form.education, { institution: "", degree: "", fieldOfStudy: "", graduationYear: "", description: "" }])}>Add education</AddButton>
                </FormSection>

                <FormSection number="3" title="Work experience">
                  <div className="space-y-4">
                    {form.workExperience.map((entry, index) => (
                      <div key={index} className="rounded-lg border border-slate-200 p-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Company or organization">
                            <input value={entry.company} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "workExperience", index, "company", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Position or job title">
                            <input value={entry.position} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "workExperience", index, "position", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Start date">
                            <input type="date" value={entry.startDate} onChange={(event) => updateArrayEntry(setForm, "workExperience", index, "startDate", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="End date">
                            <input type="date" disabled={entry.isCurrent} value={entry.endDate} onChange={(event) => updateArrayEntry(setForm, "workExperience", index, "endDate", event.target.value)} className={inputClass} />
                          </Field>
                          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                            <input type="checkbox" checked={entry.isCurrent} onChange={(event) => {
                              updateArrayEntry(setForm, "workExperience", index, "isCurrent", event.target.checked);
                              if (event.target.checked) updateArrayEntry(setForm, "workExperience", index, "endDate", "");
                            }} />
                            I currently work here
                          </label>
                          <div className="sm:col-span-2">
                            <Field label="Description">
                              <textarea value={entry.description} maxLength={3000} rows={3} onChange={(event) => updateArrayEntry(setForm, "workExperience", index, "description", event.target.value)} className={inputClass} />
                            </Field>
                          </div>
                        </div>
                        <RemoveButton onClick={() => setField("workExperience", form.workExperience.filter((_, itemIndex) => itemIndex !== index))} />
                      </div>
                    ))}
                  </div>
                  <AddButton disabled={form.workExperience.length >= 20} onClick={() => setField("workExperience", [...form.workExperience, { company: "", position: "", description: "", startDate: "", endDate: "", isCurrent: false }])}>Add work experience</AddButton>
                </FormSection>

                <FormSection number="4" title="Teaching experience">
                  <Field label="Teaching duration">
                    <input value={form.teachingExperienceDuration} maxLength={100} onChange={(event) => setField("teachingExperienceDuration", event.target.value)} placeholder="For example, 3 years" className={inputClass} />
                  </Field>
                  <Field label="Teaching experience and activities">
                    <textarea value={form.teachingExperienceDescription} maxLength={5000} rows={4} onChange={(event) => setField("teachingExperienceDescription", event.target.value)} className={inputClass} />
                  </Field>
                </FormSection>

                <FormSection number="5" title="Expertise">
                  <Field label="Subjects, technologies, or domains">
                    <textarea value={form.expertise} maxLength={3200} rows={3} onChange={(event) => setField("expertise", event.target.value)} placeholder="Separate entries with commas or new lines" className={inputClass} />
                  </Field>
                </FormSection>

                <FormSection number="6" title="Portfolio and professional links">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="LinkedIn URL">
                      <input type="url" value={form.linkedinUrl} maxLength={2048} onChange={(event) => setField("linkedinUrl", event.target.value)} placeholder="https://" className={inputClass} />
                    </Field>
                    <Field label="GitHub URL">
                      <input type="url" value={form.githubUrl} maxLength={2048} onChange={(event) => setField("githubUrl", event.target.value)} placeholder="https://" className={inputClass} />
                    </Field>
                    <Field label="Personal website">
                      <input type="url" value={form.websiteUrl} maxLength={2048} onChange={(event) => setField("websiteUrl", event.target.value)} placeholder="https://" className={inputClass} />
                    </Field>
                  </div>
                  <div className="mt-5 space-y-4">
                    {form.portfolio.map((entry, index) => (
                      <div key={index} className="rounded-lg border border-slate-200 p-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Project title">
                            <input value={entry.title} maxLength={200} onChange={(event) => updateArrayEntry(setForm, "portfolio", index, "title", event.target.value)} className={inputClass} />
                          </Field>
                          <Field label="Project URL (HTTPS)">
                            <input type="url" value={entry.projectUrl} maxLength={2048} onChange={(event) => updateArrayEntry(setForm, "portfolio", index, "projectUrl", event.target.value)} placeholder="https://" className={inputClass} />
                          </Field>
                          <div className="sm:col-span-2">
                            <Field label="Description">
                              <textarea value={entry.description} maxLength={3000} rows={2} onChange={(event) => updateArrayEntry(setForm, "portfolio", index, "description", event.target.value)} className={inputClass} />
                            </Field>
                          </div>
                        </div>
                        <RemoveButton onClick={() => setField("portfolio", form.portfolio.filter((_, itemIndex) => itemIndex !== index))} />
                      </div>
                    ))}
                  </div>
                  <AddButton disabled={form.portfolio.length >= 20} onClick={() => setField("portfolio", [...form.portfolio, { title: "", description: "", projectUrl: "" }])}>Add portfolio item</AddButton>
                </FormSection>

                <FormSection number="7" title="Required teaching demo">
                  <p className="mb-3 text-sm leading-6 text-slate-600">Upload an MP4, MOV, or WebM video up to 100 MB. You can replace it before review.</p>
                  {application?.teachingDemo && (
                    <p className="mb-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">
                      Demo uploaded{application.teachingDemo.format ? ` (${application.teachingDemo.format})` : ""}. Upload another file to replace it.
                    </p>
                  )}
                  <input type="file" accept="video/mp4,video/quicktime,video/webm" disabled={uploading || busy} onChange={(event) => void handleDemoChange(event)} className="block w-full text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:font-semibold file:text-emerald-800 hover:file:bg-emerald-100 disabled:opacity-50" />
                  {uploading && (
                    <div className="mt-3" role="status" aria-live="polite">
                      <div className="mb-1 flex justify-between text-xs text-slate-600"><span>Uploading teaching demo...</span><span>{uploadProgress}%</span></div>
                      <progress className="w-full accent-emerald-700" max={100} value={uploadProgress} />
                    </div>
                  )}
                </FormSection>

                <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-6">
                  <button type="button" disabled={busy || uploading} onClick={() => void handleSave()} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                    {busy ? "Saving..." : "Save application"}
                  </button>
                  {application?.status === "DRAFT" && (
                    <button type="submit" disabled={busy || uploading} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
                      {busy ? "Submitting..." : "Submit for review"}
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function toForm(application: TrainerApplication): ApplicationForm {
  return {
    motivation: application.motivation ?? "",
    experience: application.experience ?? "",
    professionalBio: application.professionalBio ?? "",
    linkedinUrl: application.linkedinUrl ?? "",
    githubUrl: application.githubUrl ?? "",
    websiteUrl: application.websiteUrl ?? "",
    teachingExperienceDuration: application.teachingExperienceDuration ?? "",
    teachingExperienceDescription: application.teachingExperienceDescription ?? "",
    expertise: application.expertise.join(", "),
    education: application.education.map((entry) => ({
      institution: entry.institution,
      degree: entry.degree,
      fieldOfStudy: entry.fieldOfStudy ?? "",
      graduationYear: entry.graduationYear?.toString() ?? "",
      description: entry.description ?? "",
    })),
    workExperience: application.workExperience.map((entry) => ({
      company: entry.company,
      position: entry.position,
      description: entry.description ?? "",
      startDate: entry.startDate.slice(0, 10),
      endDate: entry.endDate?.slice(0, 10) ?? "",
      isCurrent: entry.isCurrent,
    })),
    portfolio: application.portfolio.map((entry) => ({
      title: entry.title,
      description: entry.description ?? "",
      projectUrl: entry.projectUrl,
    })),
  };
}

function toProfile(form: ApplicationForm): TrainerApplicationProfile {
  return {
    motivation: form.motivation.trim(),
    experience: form.experience.trim() || null,
    professionalBio: form.professionalBio.trim() || null,
    linkedinUrl: form.linkedinUrl.trim() || null,
    githubUrl: form.githubUrl.trim() || null,
    websiteUrl: form.websiteUrl.trim() || null,
    teachingExperienceDuration: form.teachingExperienceDuration.trim() || null,
    teachingExperienceDescription: form.teachingExperienceDescription.trim() || null,
    expertise: [...new Set(form.expertise.split(/[,\n]/).map((item) => item.trim()).filter(Boolean))],
    education: form.education.map((entry) => ({
      institution: entry.institution.trim(),
      degree: entry.degree.trim(),
      fieldOfStudy: entry.fieldOfStudy.trim() || null,
      graduationYear: entry.graduationYear ? Number(entry.graduationYear) : null,
      description: entry.description.trim() || null,
    })),
    workExperience: form.workExperience.map((entry) => ({
      company: entry.company.trim(),
      position: entry.position.trim(),
      description: entry.description.trim() || null,
      startDate: entry.startDate,
      endDate: entry.isCurrent ? null : entry.endDate || null,
      isCurrent: entry.isCurrent,
    })),
    portfolio: form.portfolio.map((entry) => ({
      title: entry.title.trim(),
      description: entry.description.trim() || null,
      projectUrl: entry.projectUrl.trim(),
    })),
  };
}

function updateArrayEntry(
  setForm: Dispatch<SetStateAction<ApplicationForm>>,
  key: "education",
  index: number,
  field: keyof EducationForm,
  value: string,
): void;
function updateArrayEntry(
  setForm: Dispatch<SetStateAction<ApplicationForm>>,
  key: "workExperience",
  index: number,
  field: keyof WorkForm,
  value: string | boolean,
): void;
function updateArrayEntry(
  setForm: Dispatch<SetStateAction<ApplicationForm>>,
  key: "portfolio",
  index: number,
  field: keyof PortfolioForm,
  value: string,
): void;
function updateArrayEntry(
  setForm: Dispatch<SetStateAction<ApplicationForm>>,
  key: "education" | "workExperience" | "portfolio",
  index: number,
  field: string,
  value: string | boolean,
) {
  setForm((current) => {
    const entries = [...current[key]] as Array<Record<string, string | boolean>>;
    entries[index] = { ...entries[index], [field]: value };
    return { ...current, [key]: entries } as ApplicationForm;
  });
}

function FormSection({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-6">
      <h2 className="mb-4 text-lg font-semibold text-slate-900"><span className="mr-2 text-emerald-700">{number}.</span>{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className={labelClass}>{label}</span>{children}</label>;
}

function AddButton({ children, disabled, onClick }: { children: ReactNode; disabled: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick} className="mt-3 rounded-md border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">{children}</button>;
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="mt-3 text-sm font-medium text-rose-700 hover:text-rose-900">Remove entry</button>;
}
