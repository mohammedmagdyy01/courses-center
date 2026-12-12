"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Badge, Card, LoadingState, PageContainer, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/services/auth";
import { getTrainerStats } from "@/services/trainer";
import type { PublicUser } from "@/types/auth";
import type { TrainerStats } from "@/types/trainer";

const workspaceActions = [
  {
    href: "/trainer/courses",
    eyebrow: "Manage",
    title: "My Courses",
    description: "Manage course details, pricing, and discounts.",
  },
  {
    href: "/trainer/courses",
    eyebrow: "Content",
    title: "Manage Lessons",
    description: "Select a course to manage its lessons and videos.",
  },
  {
    href: "/trainer/enrollments",
    eyebrow: "Students",
    title: "Students & Enrollments",
    description: "View students enrolled in your courses.",
  },
  {
    href: "/trainer/payments",
    eyebrow: "Payments",
    title: "Payments & Payouts",
    description: "View payment and payout information. Platform finance handles payment approval.",
  },
  {
    href: "/trainer/payment-accounts",
    eyebrow: "Setup",
    title: "Payout Accounts",
    description: "Manage the bank or wallet details used for payouts.",
  },
];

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
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading trainer workspace..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <Alert variant="error" title="Trainer workspace could not be loaded">
            {error}
          </Alert>
        </PageContainer>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="content">
        <Card padding="lg" className="mb-8 border-s-primary border-s-4 shadow-card">
          <PageHeader
            eyebrow="Trainer Workspace"
            title={`Welcome back, ${user?.name || "Trainer"}`}
            description="Manage your courses, students, and payout information."
            className="mb-0"
            actions={
              <>
                <Link
                  href="/trainer/courses/new"
                  className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Create Course
                </Link>
                <Link
                  href="/trainer/courses"
                  className="inline-flex min-h-11 items-center justify-center rounded-control border border-border bg-surface px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  My Courses
                </Link>
              </>
            }
          />
        </Card>

        <section aria-labelledby="trainer-overview-title" className="mb-8">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="text-label font-semibold text-primary">At a glance</p>
              <h2 id="trainer-overview-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
                Overview
              </h2>
            </div>
            <Badge variant="neutral">Verified total</Badge>
          </div>

          <Card padding="lg" className="flex min-h-40 flex-col justify-between border-s-4 border-s-primary sm:flex-row sm:items-end">
            <div>
              <p className="text-label font-semibold text-primary">Total Courses</p>
              <p className="mt-3 font-display text-4xl font-bold tracking-tight text-foreground">
                {stats?.totalCourses ?? "Unavailable"}
              </p>
            </div>
            <p className="mt-4 max-w-md text-sm leading-6 text-text-secondary sm:mt-0 sm:text-end">
              Courses in your Trainer workspace.
            </p>
          </Card>
        </section>

        <section aria-labelledby="trainer-actions-title">
          <div className="mb-5">
            <p className="text-label font-semibold text-primary">Teaching tools</p>
            <h2 id="trainer-actions-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
              Workspace
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {workspaceActions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className="group h-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Card
                  padding="lg"
                  className="h-full transition-colors duration-fast group-hover:border-primary/40 group-hover:shadow-raised"
                >
                  <Badge variant="neutral">{action.eyebrow}</Badge>
                  <h3 className="mt-5 text-h3 font-semibold text-foreground">{action.title}</h3>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-text-secondary">{action.description}</p>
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
