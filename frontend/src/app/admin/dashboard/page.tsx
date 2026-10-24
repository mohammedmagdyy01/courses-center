"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/services/auth";
import { getAdminStats } from "@/services/admin";
import { PublicUser } from "@/types/auth";
import { AdminStats } from "@/types/admin";
import { formatEgp } from "@/lib/currency";

export default function AdminDashboardPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
        setStats(await getAdminStats());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load admin dashboard");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-6">
            <div className="h-20 rounded-xl bg-slate-200"></div>
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-5">
              {[1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="h-32 rounded-xl bg-slate-200"></div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !user || user.role !== "ADMIN") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          {error || "You do not have access to the admin dashboard."}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-violet-600">Admin</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">System Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">{user.name} • {user.email}</p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to dashboard
          </Link>
        </div>

        <div className="mb-12 grid gap-6 md:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-violet-600">Users</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totalUsers ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">Total accounts</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-cyan-600">Trainers</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totalTrainers ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">Course authors</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-emerald-600">Students</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totalStudents ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">Active learners</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-amber-600">Platform revenue</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{formatEgp(stats?.totalRevenue ?? 0)}</p>
            <p className="mt-1 text-xs text-slate-500">Verified payments</p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm uppercase tracking-widest text-rose-600">Pending</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.pendingPayments ?? 0}</p>
            <p className="mt-1 text-xs text-slate-500">Needs review</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-5">
          <Link href="/admin/users" className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-violet-500 hover:shadow-md">
            <p className="text-sm uppercase tracking-[0.2em] text-violet-600">Users</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Manage Users</p>
            <p className="mt-1 text-xs text-slate-500">Activate, update, or remove users</p>
          </Link>

          <Link href="/admin/categories" className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-cyan-500 hover:shadow-md">
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-600">Catalog</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Categories</p>
            <p className="mt-1 text-xs text-slate-500">Create and update groups</p>
          </Link>

          <Link href="/admin/payments" className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-amber-500 hover:shadow-md">
            <p className="text-sm uppercase tracking-[0.2em] text-amber-600">Finance</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Review Payments</p>
            <p className="mt-1 text-xs text-slate-500">Approve or reject all transactions</p>
          </Link>

          <Link href="/admin/finance" className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-emerald-600 hover:shadow-md">
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-700">Finance</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Platform Finance</p>
            <p className="mt-1 text-xs text-slate-500">Collection accounts and trainer payouts</p>
          </Link>

          <Link href="/admin/trainer-applications" className="rounded-2xl border-2 border-transparent bg-white p-6 shadow-sm ring-1 ring-slate-200 transition hover:border-emerald-600 hover:shadow-md">
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-700">People</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">Trainer Applications</p>
            <p className="mt-1 text-xs text-slate-500">Review requests to teach</p>
          </Link>
        </div>
      </div>
    </main>
  );
}
