"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { deleteAdminUser, getAdminUsers, inviteAdminByEmail, updateAdminUser } from "@/services/admin";
import { AdminUser } from "@/types/admin";
import { PaginationControls } from "@/components/pagination-controls";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [invitationSentTo, setInvitationSentTo] = useState("");
  const [invitationDelivery, setInvitationDelivery] = useState<"sent" | "logged" | null>(null);

  function getInvitationErrorMessage(error: unknown) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("already belongs to an admin") || message.includes("Email is already registered")) {
      return "هذا البريد لديه حساب بالفعل. استخدم بريدًا آخر أو راجع الحساب الموجود.";
    }
    if (message.includes("ADMIN_INVITATION_EMAIL_FAILED") || message === "Request failed") {
      return "Resend test mode only sends to your own email. Verify a domain to invite others.";
    }
    if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
      return "تعذر الاتصال بالخادم. تحقق من تشغيل الـ Backend ثم أعد المحاولة.";
    }
    return "لم نتمكن من إرسال الدعوة. راجع إعدادات البريد وحاول مرة أخرى.";
  }

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await getAdminUsers({ page, search });
        setUsers(data.users);
        setTotalPages(data.pagination.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load users");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [page, search]);

  async function handleToggleStatus(user: AdminUser) {
    try {
      const updated = await updateAdminUser(user.id, { isActive: !user.isActive });
      setUsers((current) => current.map((item) => (item.id === user.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  }

  async function handleRename(user: AdminUser) {
    const nextName = window.prompt("Update user name", user.name);
    if (!nextName || !nextName.trim()) return;

    try {
      const updated = await updateAdminUser(user.id, { name: nextName.trim() });
      setUsers((current) => current.map((item) => (item.id === user.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename user");
    }
  }

  async function handleDelete(userId: string) {
    if (!window.confirm("Delete this user?")) return;

    try {
      await deleteAdminUser(userId);
      setUsers((current) => current.filter((item) => item.id !== userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
    }
  }

  async function handleCreateAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInvitationSentTo("");
    setInvitationDelivery(null);
    setCreatingAdmin(true);
    try {
      const invitation = await inviteAdminByEmail(adminEmail);
      setAdminEmail("");
      setShowAddAdmin(false);
      setInvitationSentTo(invitation.email);
      setInvitationDelivery(invitation.delivery);
    } catch (createError) {
      setError(getInvitationErrorMessage(createError));
    } finally {
      setCreatingAdmin(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="mx-auto max-w-6xl">
          <div className="animate-pulse space-y-4">
            <div className="h-12 w-48 rounded bg-slate-200"></div>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-20 rounded-lg bg-slate-200"></div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <Link href="/admin/dashboard" className="text-sm text-violet-600 hover:text-violet-700">← Back to dashboard</Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold text-slate-900">Manage Users</h1>
            <button type="button" onClick={() => setShowAddAdmin((visible) => !visible)} className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800">
              {showAddAdmin ? "Cancel" : "Add admin"}
            </button>
          </div>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name or email..." className="mt-4 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-violet-500" />
        </div>

        {showAddAdmin && (
          <form onSubmit={handleCreateAdmin} className="mb-6 grid gap-4 rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <div>
              <label htmlFor="new-admin-email" className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
              <input id="new-admin-email" type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} required className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-violet-600" />
            </div>
            <div>
              <button type="submit" disabled={creatingAdmin} className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
                {creatingAdmin ? "Sending invitation..." : "Send admin invitation"}
              </button>
            </div>
          </form>
        )}
        {invitationSentTo && (
          <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            {invitationDelivery === "sent"
              ? `Admin invitation email sent to ${invitationSentTo}. The link expires in 24 hours.`
              : `Email is not configured. The invitation link for ${invitationSentTo} was written to the backend development log; it expires in 24 hours.`}
          </div>
        )}
        <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />

        {error && <div className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="space-y-4">
          {users.map((user) => (
            <div key={user.id} className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-lg font-semibold text-slate-900">{user.name}</h2>
                    <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700">{user.role}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{user.email}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {user.isActive ? "Active account" : "Inactive account"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRename(user)}
                    className="rounded px-4 py-2 text-sm font-medium text-cyan-700 hover:bg-cyan-50"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(user)}
                    className="rounded px-4 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50"
                  >
                    {user.isActive ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(user.id)}
                    className="rounded px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
