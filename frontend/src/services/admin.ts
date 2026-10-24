import { apiFetch } from "@/lib/api";
import { Payment } from "@/types/payment";
import { AdminCategory, AdminStats, AdminUser } from "@/types/admin";
import { formatEgp } from "@/lib/currency";

export function formatCurrency(value: number | string) {
  return formatEgp(value);
}

export async function getAdminUsers(params: { page?: number; pageSize?: number; search?: string } = {}) {
  const query = new URLSearchParams({ page: String(params.page ?? 1), pageSize: String(params.pageSize ?? 12), search: params.search ?? "" });
  return apiFetch<{ users: AdminUser[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(`/admin?${query}`);
}

export async function inviteAdminByEmail(email: string) {
  const { invitation } = await apiFetch<{ invitation: { email: string; expiresAt: string; delivery: "sent" | "logged" } }>("/admin-invitations", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return invitation;
}

export async function updateAdminUser(
  userId: string,
  payload: { name?: string; isActive?: boolean },
): Promise<AdminUser> {
  const { user } = await apiFetch<{ user: AdminUser }>(`/admin/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return user;
}

export async function deleteAdminUser(userId: string): Promise<void> {
  await apiFetch(`/admin/${userId}`, { method: "DELETE" });
}

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const { categories } = await apiFetch<{ categories: AdminCategory[] }>("/categories");
  return categories;
}

export async function createCategory(name: string): Promise<AdminCategory> {
  const { category } = await apiFetch<{ category: AdminCategory }>("/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return category;
}

export async function updateCategory(categoryId: string, name: string): Promise<AdminCategory> {
  const { category } = await apiFetch<{ category: AdminCategory }>(`/categories/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
  return category;
}

export async function deleteCategory(categoryId: string): Promise<void> {
  await apiFetch(`/categories/${categoryId}`, { method: "DELETE" });
}

export async function getAdminPayments(params: { page?: number; pageSize?: number; search?: string } = {}) {
  const query = new URLSearchParams({ page: String(params.page ?? 1), pageSize: String(params.pageSize ?? 12), search: params.search ?? "" });
  return apiFetch<{ payments: Payment[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(`/payments?${query}`);
}

export async function reviewAdminPayment(
  paymentId: string,
  payload: { status: "VERIFIED" | "REJECTED"; rejectionReason?: string },
): Promise<Payment> {
  const { payment } = await apiFetch<{ payment: Payment }>(`/payments/${paymentId}/review`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return payment;
}

export async function refundAdminPayment(paymentId: string, payload: {
  refundReference: string;
  reason: string;
  refundSent: true;
}) {
  return apiFetch<{ payment: Payment; refund: NonNullable<Payment["refund"]> }>(`/payments/${paymentId}/refund`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAdminStats(): Promise<AdminStats> {
  try {
    const [users, payments] = await Promise.all([
      getAdminUsers({ pageSize: 100 }),
      getAdminPayments({ pageSize: 100 }),
    ]);

    const totalUsers = users.users.length;
    const totalTrainers = users.users.filter((user) => user.role === "TRAINER").length;
    const totalStudents = users.users.filter((user) => user.role === "USER").length;
    const totalRevenue = payments.payments
      .filter((payment) => payment.status === "VERIFIED")
      .reduce((sum, payment) => sum + Number(payment.platformAmount || 0), 0);
    const pendingPayments = payments.payments.filter((payment) => payment.status === "PENDING").length;

    return {
      totalUsers,
      totalTrainers,
      totalStudents,
      totalRevenue,
      pendingPayments,
    };
  } catch {
    return {
      totalUsers: 0,
      totalTrainers: 0,
      totalStudents: 0,
      totalRevenue: 0,
      pendingPayments: 0,
    };
  }
}
