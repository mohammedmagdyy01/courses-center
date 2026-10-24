"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getTrainerStats } from "@/services/trainer";
import { TrainerStats } from "@/types/trainer";
import { getCurrentUser } from "@/services/auth";
import { PublicUser } from "@/types/auth";
import { formatEgp } from "@/lib/currency";

export default function TrainerDashboard() {
  const [stats, setStats] = useState<TrainerStats | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [userData, statsData] = await Promise.all([
          getCurrentUser(),
          getTrainerStats(),
        ]);
        setUser(userData);
        setStats(statsData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-7xl">
          <div className="animate-pulse space-y-8">
            <div className="h-20 rounded-lg bg-slate-200"></div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 rounded-lg bg-slate-200"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-lg bg-red-50 p-6 text-red-600">
            <p className="font-semibold">Error loading trainer dashboard</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-12 flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">Trainer Dashboard</h1>
            <p className="mt-2 text-slate-600">Welcome back, {user?.name}</p>
          </div>
          <Link
            href="/trainer/courses/new"
            className="rounded-lg bg-cyan-600 px-6 py-3 font-semibold text-white hover:bg-cyan-700 transition"
          >
            + New Course
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="mb-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-cyan-600">Total</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totalCourses}</p>
            <p className="mt-1 text-xs text-slate-500">Courses created</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-emerald-600">Students</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totalStudents}</p>
            <p className="mt-1 text-xs text-slate-500">Enrolled learners</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-amber-600">Trainer earnings</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {formatEgp(stats?.totalRevenue ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Net share from verified payments</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-rose-600">Pending</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.pendingPayments}</p>
            <p className="mt-1 text-xs text-slate-500">Awaiting review</p>
          </div>
        </div>

        {/* Action Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
          <Link
            href="/trainer/courses"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-cyan-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-600">Manage</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">My Courses</p>
            <p className="mt-1 text-xs text-slate-500">Create, edit, or delete</p>
          </Link>

          <Link
            href="/trainer/courses"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-sky-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-sky-600">Content</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Upload Videos</p>
            <p className="mt-1 text-xs text-slate-500">Manage lessons and Cloudinary videos</p>
          </Link>

          <Link
            href="/trainer/enrollments"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-emerald-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-600">Students</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Enrollments</p>
            <p className="mt-1 text-xs text-slate-500">View all enrolled students</p>
          </Link>

          <Link
            href="/trainer/payments"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-amber-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-amber-600">Payments</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Review</p>
            <p className="mt-1 text-xs text-slate-500">Approve or reject payments</p>
          </Link>

          <Link
            href="/trainer/payment-accounts"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-amber-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-amber-600">Setup</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Payment Accounts</p>
            <p className="mt-1 text-xs text-slate-500">Add your bank or wallet details</p>
          </Link>

          <Link
            href="/dashboard"
            className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-violet-500 hover:shadow-md"
          >
            <p className="text-sm uppercase tracking-[0.2em] text-violet-600">Account</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Settings</p>
            <p className="mt-1 text-xs text-slate-500">Profile and preferences</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
