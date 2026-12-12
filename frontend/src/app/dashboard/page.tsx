"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/services/auth";
import type { PublicUser } from "@/types/auth";
import { Alert, Badge, Card, LoadingState, PageContainer, PageHeader } from "@/components/ui";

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

  if (loading) {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading dashboard..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="narrow" className="flex min-h-[60vh] items-center">
          <Alert variant="warning" title="Session unavailable">
            <p>You are not logged in.</p>
            <div className="mt-4">
              <Link href="/login" className="font-semibold text-primary underline underline-offset-4">
                Go to login
              </Link>
            </div>
          </Alert>
        </PageContainer>
      </main>
    );
  }

  const roleLabel = {
    ADMIN: "Admin",
    TRAINER: "Trainer",
    USER: "Student",
  }[user.role];

  const shortcuts = [
    {
      href: "/courses",
      eyebrow: "Explore",
      title: "Browse courses",
      description: "Discover courses and choose what to learn next.",
      variant: "primary" as const,
    },
    {
      href: "/my-courses",
      eyebrow: "Learning",
      title: "My courses",
      description: "Return to courses you are enrolled in.",
      variant: "neutral" as const,
    },
    {
      href: "/progress",
      eyebrow: "Your activity",
      title: "Progress",
      description: "Review your lesson and learning progress.",
      variant: "neutral" as const,
    },
    {
      href: "/payments",
      eyebrow: "Account",
      title: "Payments",
      description: "View your payment history and status.",
      variant: "neutral" as const,
    },
    {
      href: "/notifications",
      eyebrow: "Updates",
      title: "Notifications",
      description: "Check recent account and course updates.",
      variant: "neutral" as const,
    },
  ];

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="content">
        <Card padding="lg" className="mb-8 border-s-primary border-s-4 shadow-card">
          <PageHeader
            eyebrow="Learning space"
            title={`Welcome, ${user.name}`}
            description="Your learning and account shortcuts, all in one place."
            actions={
              <>
                <Badge variant="primary">{roleLabel}</Badge>
                {user.role === "TRAINER" && (
                  <Link
                    href="/trainer/dashboard"
                    className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Trainer Hub
                  </Link>
                )}
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin/dashboard"
                    className="inline-flex min-h-10 items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Admin Hub
                  </Link>
                )}
              </>
            }
          />
          <p className="border-t border-border pt-4 text-sm text-text-secondary">{user.email}</p>
        </Card>

        <section aria-labelledby="dashboard-shortcuts-title">
          <div className="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-label font-semibold text-primary">Your account</p>
              <h2 id="dashboard-shortcuts-title" className="mt-1 text-h2 font-semibold tracking-tight text-foreground">
                Learning shortcuts
              </h2>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shortcuts.map((shortcut) => (
              <Link
                key={shortcut.href}
                href={shortcut.href}
                className="group block h-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Card
                  padding="md"
                  className="h-full transition-colors duration-fast group-hover:border-primary/40 group-hover:shadow-raised"
                >
                  <Badge variant={shortcut.variant}>{shortcut.eyebrow}</Badge>
                  <h3 className="mt-4 text-h3 font-semibold text-foreground">{shortcut.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-text-secondary">{shortcut.description}</p>
                  <span className="mt-5 block text-sm font-semibold text-primary group-hover:underline group-hover:underline-offset-4">
                    Open
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {user.role === "USER" && (
          <section className="mt-8" aria-labelledby="trainer-application-title">
            <Card padding="lg" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Badge variant="accent">Teach on Courses Center</Badge>
                <h2 id="trainer-application-title" className="mt-3 text-h3 font-semibold text-foreground">
                  Become a trainer
                </h2>
                <p className="mt-1 text-sm leading-6 text-text-secondary">
                  Tell us about your teaching interests and experience.
                </p>
              </div>
              <Link
                href="/trainer-application"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Apply to become a trainer
              </Link>
            </Card>
          </section>
        )}
      </PageContainer>
    </main>
  );
}
