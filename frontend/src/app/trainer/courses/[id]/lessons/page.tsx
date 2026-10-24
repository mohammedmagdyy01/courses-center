"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  createTrainerLesson,
  deleteTrainerLesson,
  getTrainerCourse,
  getTrainerLessons,
  updateTrainerLesson,
  uploadLessonVideo,
} from "@/services/trainer";
import { TrainerCourse, TrainerLesson } from "@/types/trainer";

function getVideoThumbnail(contentUrl: string) {
  if (contentUrl.includes("res.cloudinary.com") && contentUrl.includes("/video/upload/")) {
    return contentUrl
      .replace("/video/upload/", "/video/upload/so_0,w_640,h_360,c_fill/")
      .replace(/\.(mp4|mov|webm)(\?.*)?$/i, ".jpg");
  }

  return null;
}

export default function TrainerLessonsPage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const [course, setCourse] = useState<TrainerCourse | null>(null);
  const [lessons, setLessons] = useState<TrainerLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", description: "", isPublished: false });
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", description: "", isPublished: false });

  useEffect(() => {
    async function load() {
      try {
        const [courseData, lessonData] = await Promise.all([
          getTrainerCourse(courseId),
          getTrainerLessons(courseId),
        ]);
        setCourse(courseData);
        setLessons(lessonData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load lessons");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [courseId]);

  async function handleCreateLesson(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Lesson title is required");
      return;
    }

    try {
      setSaving(true);
      const lesson = await createTrainerLesson({
        courseId,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        position: lessons.length + 1,
        isPublished: form.isPublished,
      });
      setLessons((current) => [...current, lesson]);
      setForm({ title: "", description: "", isPublished: false });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create lesson");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(lessonId: string, file: File | undefined) {
    if (!file) return;
    try {
      setUploadingId(lessonId);
      const updated = await uploadLessonVideo(lessonId, file);
      setLessons((current) => current.map((lesson) => (lesson.id === lessonId ? updated : lesson)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload video");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleDelete(lessonId: string) {
    if (!window.confirm("Delete this lesson?")) return;
    try {
      await deleteTrainerLesson(lessonId);
      setLessons((current) => current.filter((lesson) => lesson.id !== lessonId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete lesson");
    }
  }

  function startEditing(lesson: TrainerLesson) {
    setEditingId(lesson.id);
    setEditForm({
      title: lesson.title,
      description: lesson.description || "",
      isPublished: lesson.isPublished,
    });
  }

  async function handleUpdateLesson(event: React.FormEvent, lessonId: string) {
    event.preventDefault();
    try {
      setSaving(true);
      const updated = await updateTrainerLesson(lessonId, {
        title: editForm.title.trim(),
        description: editForm.description.trim() || null,
        isPublished: editForm.isPublished,
      });
      setLessons((current) => current.map((lesson) => lesson.id === lessonId ? updated : lesson));
      setEditingId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update lesson");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main className="min-h-screen bg-slate-100 p-8"><div className="mx-auto max-w-6xl animate-pulse"><div className="h-10 w-72 rounded bg-slate-200" /></div></main>;
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <Link href="/trainer/courses" className="text-sm font-medium text-cyan-700 hover:text-cyan-800">← Back to courses</Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-600">Content Studio</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{course?.title || "Course lessons"}</h1>
          <p className="mt-2 text-slate-600">Create lessons and upload their videos to Cloudinary.</p>
        </div>

        {error && <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <form onSubmit={handleCreateLesson} className="h-fit rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Add a lesson</h2>
            <p className="mt-1 text-sm text-slate-500">The video is uploaded separately after the lesson is created.</p>
            <div className="mt-6 space-y-4">
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Lesson title"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Lesson description"
                rows={4}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />
              <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(event) => setForm({ ...form, isPublished: event.target.checked })}
                  className="h-4 w-4 accent-cyan-600"
                />
                Publish lesson for students
              </label>
              <button disabled={saving} className="w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50">
                {saving ? "Creating..." : "Create lesson"}
              </button>
            </div>
          </form>

          <section className="space-y-4">
            {lessons.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/60 p-12 text-center text-slate-500">No lessons yet.</div>
            ) : lessons.map((lesson) => (
              <article key={lesson.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                {lesson.contentUrl && (
                  <a
                    href={lesson.contentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group relative mb-5 block aspect-video overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-cyan-950 to-violet-950"
                    aria-label={`Open video for ${lesson.title}`}
                  >
                    {getVideoThumbnail(lesson.contentUrl) && (
                      <div
                        role="img"
                        aria-label={`${lesson.title} video thumbnail`}
                        style={{ backgroundImage: `url(${getVideoThumbnail(lesson.contentUrl)})` }}
                        className="h-full w-full bg-cover bg-center transition duration-300 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-950/20 transition group-hover:bg-slate-950/35">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-xl text-slate-950 shadow-xl transition group-hover:scale-110">▶</span>
                    </span>
                  </a>
                )}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    {editingId === lesson.id ? (
                      <form onSubmit={(event) => handleUpdateLesson(event, lesson.id)} className="space-y-3">
                        <input value={editForm.title} onChange={(event) => setEditForm({ ...editForm, title: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold" required />
                        <textarea value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={editForm.isPublished} onChange={(event) => setEditForm({ ...editForm, isPublished: event.target.checked })} className="accent-cyan-600" /> Published for students</label>
                        <div className="flex gap-2"><button disabled={saving} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save"}</button><button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600">Cancel</button></div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-sm font-bold text-cyan-700">{lesson.position}</span>
                          <h2 className="text-lg font-bold text-slate-900">{lesson.title}</h2>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-600">{lesson.description || "No description yet."}</p>
                      </>
                    )}
                    <p className="mt-3 text-xs font-medium text-slate-500">{lesson.contentUrl ? "Video uploaded" : "Video not uploaded"} · {lesson.isPublished ? "Published" : "Draft"}</p>
                  </div>
                  {editingId !== lesson.id && <div className="flex gap-3"><button type="button" onClick={() => startEditing(lesson)} className="text-sm font-semibold text-cyan-700 hover:text-cyan-800">Edit</button><button type="button" onClick={() => handleDelete(lesson.id)} className="text-sm font-semibold text-red-600 hover:text-red-700">Delete</button></div>}
                </div>

                <div className="mt-5 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <label className="cursor-pointer text-sm font-semibold text-cyan-700 hover:text-cyan-800">
                    {uploadingId === lesson.id ? "Uploading to Cloudinary..." : lesson.contentUrl ? "Replace video" : "Upload video"}
                    <input type="file" accept="video/*" disabled={uploadingId === lesson.id} onChange={(event) => handleUpload(lesson.id, event.target.files?.[0])} className="sr-only" />
                  </label>
                  {lesson.contentUrl && <a href={lesson.contentUrl} target="_blank" rel="noreferrer" className="text-xs text-slate-500 hover:text-slate-700">Open playback URL</a>}
                </div>
              </article>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
