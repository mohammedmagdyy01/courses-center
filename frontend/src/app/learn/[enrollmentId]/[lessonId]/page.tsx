"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getEnrollments } from "@/services/enrollments";
import { getProgress, updateLessonProgress } from "@/services/progress";
import { Enrollment } from "@/types/enrollment";

export default function CoursePlayerPage() {
  const params = useParams<{ enrollmentId: string; lessonId: string }>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedTime, setSavedTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const lastSyncedTimeRef = useRef(0);

  const storageKey = `course-progress:${params.enrollmentId}:${params.lessonId}`;
  const lesson = useMemo(
    () => enrollment?.course.lessons.find((item) => item.id === params.lessonId),
    [enrollment, params.lessonId],
  );

  useEffect(() => {
    async function load() {
      try {
        const [enrollments, progressItems] = await Promise.all([getEnrollments(), getProgress()]);
        const found = enrollments.find((item) => item.id === params.enrollmentId);
        if (!found) throw new Error("Enrollment not found");
        setEnrollment(found);
        const savedProgress = progressItems.find((item) => item.id === found.id)?.progress.find((item) => item.lessonId === params.lessonId);
        setCompleted(Boolean(savedProgress?.completedAt));
        const stored = window.localStorage.getItem(storageKey);
        setSavedTime(Math.max(savedProgress?.watchedSeconds ?? 0, stored ? Number(stored) : 0));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Failed to load course");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [params.enrollmentId, params.lessonId, storageKey]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !savedTime) return;
    const player = video;

    function restorePosition() {
      if (savedTime < player.duration) player.currentTime = savedTime;
    }

    player.addEventListener("loadedmetadata", restorePosition, { once: true });
    return () => player.removeEventListener("loadedmetadata", restorePosition);
  }, [savedTime, lesson?.contentUrl]);

  function handleTimeUpdate() {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.currentTime)) return;
    window.localStorage.setItem(storageKey, String(Math.floor(video.currentTime)));
    setCurrentTime(video.currentTime);
    setSavedTime(video.currentTime);
    if (Math.abs(video.currentTime - lastSyncedTimeRef.current) >= 5 && enrollment && lesson) {
      lastSyncedTimeRef.current = video.currentTime;
      void updateLessonProgress(lesson.id, completed, video.currentTime);
    }
  }

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  }

  function seekTo(value: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = value;
    setCurrentTime(value);
    setSavedTime(value);
    window.localStorage.setItem(storageKey, String(Math.floor(value)));
  }

  function handleLoadedMetadata() {
    const video = videoRef.current;
    if (!video) return;
    setDuration(video.duration);
    video.volume = volume;
    video.playbackRate = playbackRate;
    if (savedTime > 0 && savedTime < video.duration - 1) {
      video.currentTime = savedTime;
      setCurrentTime(savedTime);
    }
  }

  function handleVideoEnded() {
    setIsPlaying(false);
    window.localStorage.removeItem(storageKey);
    void handleComplete();
  }

  function handleVolumeChange(value: number) {
    if (!videoRef.current) return;
    videoRef.current.volume = value;
    setVolume(value);
  }

  function handleRateChange(value: number) {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = value;
    setPlaybackRate(value);
  }

  async function handleComplete() {
    if (!enrollment || !lesson || completed) return;
    try {
      setSaving(true);
      await updateLessonProgress(lesson.id, true, currentTime);
      setCompleted(true);
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : "Failed to save progress");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="min-h-screen bg-slate-100 p-8 text-slate-600">Loading course player...</main>;
  if (error || !enrollment || !lesson) return <main className="min-h-screen bg-slate-100 p-8"><div className="mx-auto max-w-3xl rounded-2xl bg-red-50 p-6 text-red-700">{error || "Lesson not found"}</div></main>;

  const isLocked = enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED";
  const currentCompleted = completed || false;

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/my-courses" className="text-sm font-medium text-cyan-700 hover:text-cyan-800">← My courses</Link>
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Course player</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">{enrollment.course.title}</h1>
          </div>
          <Link href="/progress" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Progress overview</Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="h-fit rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <p className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Lessons</p>
            <div className="mt-3 space-y-1">
              {enrollment.course.lessons.map((item) => {
                const isCurrent = item.id === lesson.id;
                const isDone = item.id === lesson.id && completed;
                return (
                  <Link key={item.id} href={`/learn/${enrollment.id}/${item.id}`} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isCurrent ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${isCurrent ? "bg-cyan-400 text-slate-950" : "bg-slate-100 text-slate-600"}`}>{isDone ? "✓" : item.position}</span>
                    <span className="flex-1">{item.title}</span>
                    {!item.contentUrl && <span className="text-xs opacity-60">Soon</span>}
                  </Link>
                );
              })}
            </div>
          </aside>

          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">Lesson {lesson.position}</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">{lesson.title}</h2>
              </div>
              {currentCompleted && <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">Completed</span>}
            </div>

            {isLocked ? (
              <div className="flex aspect-video items-center justify-center rounded-2xl bg-slate-900 p-8 text-center text-white">
                <div>
                  <p className="text-4xl">🔒</p>
                  <h3 className="mt-4 text-xl font-bold">This lesson is locked</h3>
                  <p className="mt-2 text-sm text-slate-300">Complete payment review to unlock the course.</p>
                  <Link href={`/payments/new/${enrollment.id}`} className="mt-5 inline-block rounded-xl bg-cyan-400 px-5 py-3 font-semibold text-slate-950">Submit payment</Link>
                </div>
              </div>
            ) : lesson.contentUrl ? (
              <div className="overflow-hidden rounded-2xl bg-slate-950 shadow-2xl shadow-slate-900/20">
                <video
                  ref={videoRef}
                  preload="metadata"
                  src={lesson.contentUrl}
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={handleVideoEnded}
                  onClick={togglePlay}
                  className="aspect-video w-full cursor-pointer bg-slate-950"
                />
                <div className="space-y-3 border-t border-white/10 bg-slate-950 px-4 py-3 text-white">
                  <input aria-label="Video progress" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={(event) => seekTo(Number(event.target.value))} className="h-1.5 w-full cursor-pointer accent-cyan-400" />
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                    <button type="button" onClick={togglePlay} className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-400 text-base font-bold text-slate-950 hover:bg-cyan-300" aria-label={isPlaying ? "Pause video" : "Play video"}>{isPlaying ? "Ⅱ" : "▶"}</button>
                    <span className="min-w-20 tabular-nums">{formatTime(currentTime)} / {formatTime(duration)}</span>
                    <label className="flex items-center gap-2" aria-label="Volume"><span>🔊</span><input type="range" min={0} max={1} step={0.05} value={volume} onChange={(event) => handleVolumeChange(Number(event.target.value))} className="w-20 accent-cyan-400" /></label>
                    <label className="ml-auto flex items-center gap-2"><span>Speed</span><select value={playbackRate} onChange={(event) => handleRateChange(Number(event.target.value))} className="rounded-md border border-white/15 bg-white/10 px-2 py-1 text-xs text-white outline-none"><option value={0.75} className="text-slate-900">0.75x</option><option value={1} className="text-slate-900">1x</option><option value={1.25} className="text-slate-900">1.25x</option><option value={1.5} className="text-slate-900">1.5x</option><option value={2} className="text-slate-900">2x</option></select></label>
                    <button type="button" onClick={() => void videoRef.current?.requestFullscreen()} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-base hover:bg-white/20" aria-label="Enter fullscreen">⛶</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-2xl bg-slate-900 text-slate-300">Video is not available yet.</div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">{savedTime > 0 && !isLocked ? `Resume position: ${Math.floor(savedTime)}s` : "Watch at your own pace"}</p>
              {!isLocked && lesson.contentUrl && (
                <button type="button" onClick={handleComplete} disabled={saving || currentCompleted} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {saving ? "Saving..." : currentCompleted ? "Lesson completed" : "Mark as completed"}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function formatTime(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const totalSeconds = Math.floor(value);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
