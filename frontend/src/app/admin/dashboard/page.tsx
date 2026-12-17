"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, LoadingState, PageContainer, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/services/auth";
import { getAdminStats } from "@/services/admin";
import { getTrainerApplications } from "@/services/trainer-applications";
import type { PublicUser } from "@/types/auth";
import type { AdminStats } from "@/types/admin";

export default function AdminDashboardPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingApplications, setPendingApplications] = useState<number | null>(null);
  const [pendingApplicationsLoading, setPendingApplicationsLoading] = useState(true);
  const [pendingApplicationsError, setPendingApplicationsError] = useState(false);
  const [pendingApplicationsRequest, setPendingApplicationsRequest] = useState(0);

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

  useEffect(() => {
    let active = true;

    getTrainerApplications("PENDING", 1, 1)
      .then((result) => {
        if (active) setPendingApplications(result.pagination.total);
      })
      .catch((requestError: unknown) => {
        console.error("Failed to load pending trainer applications", requestError);
        if (active) setPendingApplicationsError(true);
      })
      .finally(() => {
        if (active) setPendingApplicationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pendingApplicationsRequest]);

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

        <section aria-labelledby="admin-pending-title">
          <div className="mb-5">
            <p className="text-label font-semibold text-accent">Needs attention</p>
            <h2 id="admin-pending-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
              Pending operations
            </h2>
          </div>

          {pendingApplicationsLoading ? (
            <Card padding="lg">
              <LoadingState label="Checking trainer applications..." />
            </Card>
          ) : pendingApplicationsError ? (
            <Alert variant="error" title="Pending operations could not be loaded">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p>Please retry to check for trainer applications awaiting review.</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPendingApplicationsLoading(true);
                    setPendingApplicationsError(false);
                    setPendingApplicationsRequest((current) => current + 1);
                  }}
                >
                  Try again
                </Button>
              </div>
            </Alert>
          ) : pendingApplications === 0 ? (
            <Card padding="lg" className="border-s-success border-s-4">
              <Badge variant="success">Up to date</Badge>
              <h3 className="mt-4 text-h3 font-semibold text-foreground">No trainer applications awaiting review</h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                There are currently no pending applications in the review queue.
              </p>
            </Card>
          ) : pendingApplications !== null ? (
            <Link
              href="/admin/trainer-applications"
              className="group block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Card
                padding="lg"
                className="transition-colors duration-fast group-hover:border-primary/40 group-hover:shadow-raised"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Badge variant="warning">Needs review</Badge>
                    <h3 className="mt-4 text-h3 font-semibold text-foreground">
                      Trainer applications awaiting review
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-text-secondary">
                      {pendingApplications} pending application{pendingApplications === 1 ? "" : "s"} in the review queue.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-display text-4xl font-bold tracking-tight text-foreground">
                      {pendingApplications}
                    </span>
                    <span className="text-sm font-semibold text-primary group-hover:underline group-hover:underline-offset-4">
                      Review applications
                    </span>
                  </div>
                </div>
              </Card>
            </Link>
          ) : null}
        </section>
      </PageContainer>
    </main>
  );
}
