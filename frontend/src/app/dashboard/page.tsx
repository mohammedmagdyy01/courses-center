"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser, logoutUser } from "@/services/auth";
import { PublicUser } from "@/types/auth";

export default function DashboardPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function handleLogout() {
    await logoutUser();
    window.location.href = "/login";
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="text-slate-600">Loading dashboard...</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-6 text-center text-yellow-900">
          You are not logged in.
          <div className="mt-4">
            <Link href="/login" className="font-semibold text-yellow-800 underline">
              Go to login
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-600">Dashboard</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Welcome, {user.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{user.email} • {user.role}</p>
          </div>

          <div className="flex gap-3">
            {user.role === "TRAINER" && (
              <Link
                href="/trainer/dashboard"
                className="rounded-xl bg-cyan-600 px-4 py-2 font-medium text-white transition hover:bg-cyan-700"
              >
                Trainer Hub
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-300 px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          <Link
            href="/courses"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-cyan-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-600">Browse</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Courses</p>
            <p className="mt-1 text-xs text-slate-500">Explore</p>
          </Link>

          <Link
            href="/my-courses"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-emerald-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-600">Learning</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Courses</p>
            <p className="mt-1 text-xs text-slate-500">Active</p>
          </Link>

          <Link
            href="/progress"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-violet-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-violet-600">Track</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Progress</p>
            <p className="mt-1 text-xs text-slate-500">Lessons</p>
          </Link>

          <Link
            href="/payments"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-amber-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-amber-600">Pay</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Payments</p>
            <p className="mt-1 text-xs text-slate-500">History</p>
          </Link>

          <Link
            href="/notifications"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-rose-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-rose-600">Alerts</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Updates</p>
            <p className="mt-1 text-xs text-slate-500">Notifications</p>
          </Link>
        </div>
      </div>
    </main>
  );
}
