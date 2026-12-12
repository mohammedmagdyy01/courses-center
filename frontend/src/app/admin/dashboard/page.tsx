"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Badge, Card, LoadingState, PageContainer, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/services/auth";
import { getAdminStats } from "@/services/admin";
import type { PublicUser } from "@/types/auth";
import type { AdminStats } from "@/types/admin";

const adminOperations = [
  {
    href: "/admin/users",
    eyebrow: "Users",
    title: "User Management",
    description: "Search and manage platform users and roles.",
  },
  {
    href: "/admin/trainer-applications",
    eyebrow: "People",
    title: "Trainer Applications",
    description: "Review and manage applications from prospective Trainers.",
  },
  {
    href: "/admin/categories",
    eyebrow: "Catalog",
    title: "Categories",
    description: "Create, rename, and organize course categories.",
  },
  {
    href: "/admin/payments",
    eyebrow: "Finance",
    title: "Payment Review",
    description: "Review pending student payments and manage existing payment operations.",
  },
  {
    href: "/admin/finance",
    eyebrow: "Finance",
    title: "Platform Finance",
    description: "Manage platform accounts, commission settings, and Trainer payouts.",
  },
];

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
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading administration workspace..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (error || !user || user.role !== "ADMIN") {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="narrow" className="flex min-h-[60vh] items-center">
          <Alert variant="error" title="Administration access unavailable">
            {error || "You do not have access to the admin dashboard."}
          </Alert>
        </PageContainer>
      </main>
    );
  }

  const overviewMetrics = [
    {
      label: "Total Users",
      value: stats?.totalUsers,
      description: "All platform accounts",
    },
    {
      label: "Active Trainers",
      value: stats?.activeTrainers,
      description: "Trainers available on the platform",
    },
    {
      label: "Active Learners",
      value: stats?.activeLearners,
      description: "Learners with active accounts",
    },
  ];

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="content">
        <Card padding="lg" className="mb-8 border-s-primary border-s-4 shadow-card">
          <PageHeader
            eyebrow="Administration"
            title={`Welcome back, ${user.name}`}
            description={
              <span className="block break-words">
                <span className="font-medium text-foreground">{user.email}</span>
                <span className="mt-1 block text-sm">Platform operations and account oversight.</span>
              </span>
            }
            className="mb-0"
            actions={
              <>
                <Link
                  href="/admin/payments"
                  className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Review Payments
                </Link>
                <Link
                  href="/admin/users"
                  className="inline-flex min-h-11 items-center justify-center rounded-control border border-border bg-surface px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Manage Users
                </Link>
              </>
            }
          />
        </Card>

        <section aria-labelledby="admin-overview-title" className="mb-8">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-label font-semibold text-primary">Platform snapshot</p>
              <h2 id="admin-overview-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
                Overview
              </h2>
            </div>
            <Badge variant="neutral">Verified totals</Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {overviewMetrics.map((metric) => (
              <Card
                key={metric.label}
                padding="lg"
                className="min-h-40 border-s-primary border-s-4"
              >
                <p className="text-label font-semibold text-primary">{metric.label}</p>
                <p className="mt-3 font-display text-4xl font-bold tracking-tight text-foreground">
                  {metric.value ?? "Unavailable"}
                </p>
                <p className="mt-3 text-sm leading-6 text-text-secondary">{metric.description}</p>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="admin-workspace-title">
          <div className="mb-5">
            <p className="text-label font-semibold text-primary">Administration tools</p>
            <h2 id="admin-workspace-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
              Operations
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {adminOperations.map((operation) => (
              <Link
                key={operation.title}
                href={operation.href}
                className="group h-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Card
                  padding="lg"
                  className="h-full transition-colors duration-fast group-hover:border-primary/40 group-hover:shadow-raised"
                >
                  <Badge variant="neutral">{operation.eyebrow}</Badge>
                  <h3 className="mt-5 text-h3 font-semibold text-foreground">{operation.title}</h3>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-text-secondary">{operation.description}</p>
                  <span className="mt-5 block text-sm font-semibold text-primary group-hover:underline group-hover:underline-offset-4">
                    Open
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </PageContainer>
    </main>
  );
}
