"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, PageContainer, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/services/auth";
import { getTrainerCourses, getTrainerStats } from "@/services/trainer";
import { getTrainerPayouts } from "@/services/payments";
import type { PublicUser } from "@/types/auth";
import type { TrainerPayout } from "@/types/payment";
import type { TrainerCourse, TrainerStats } from "@/types/trainer";
import { TrainerDashboardContent, TrainerDashboardSkeleton } from "./components/trainer-dashboard-content";

type TrainerDashboardData = {
  user: PublicUser;
  stats: TrainerStats;
  courses: TrainerCourse[];
};

async function fetchTrainerDashboardData(): Promise<TrainerDashboardData> {
  const [user, stats, courses] = await Promise.all([
    getCurrentUser(),
    getTrainerStats(),
    getTrainerCourses(),
  ]);
  return { user, stats, courses };
}

export default function TrainerDashboard() {
  const coreRequestId = useRef(0);
  const payoutRequestId = useRef(0);
  const [data, setData] = useState<TrainerDashboardData | null>(null);
  const [coreLoading, setCoreLoading] = useState(true);
  const [coreError, setCoreError] = useState(false);
  const [payouts, setPayouts] = useState<TrainerPayout[]>([]);
  const [payoutLoading, setPayoutLoading] = useState(true);
  const [payoutError, setPayoutError] = useState(false);

  useEffect(() => {
    const requestId = ++coreRequestId.current;
    fetchTrainerDashboardData()
      .then((result) => {
        if (coreRequestId.current === requestId) setData(result);
      })
      .catch((error: unknown) => {
        console.error("Failed to load trainer dashboard", error);
        if (coreRequestId.current === requestId) setCoreError(true);
      })
      .finally(() => {
        if (coreRequestId.current === requestId) setCoreLoading(false);
      });

    return () => {
      coreRequestId.current += 1;
    };
  }, []);

  useEffect(() => {
    const requestId = ++payoutRequestId.current;
    getTrainerPayouts()
      .then((result) => {
        if (payoutRequestId.current === requestId) {
          setPayouts(result);
          setPayoutError(false);
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to load trainer payout attention", error);
        if (payoutRequestId.current === requestId) setPayoutError(true);
      })
      .finally(() => {
        if (payoutRequestId.current === requestId) setPayoutLoading(false);
      });

    return () => {
      payoutRequestId.current += 1;
    };
  }, []);

  function retryCoreData() {
    const requestId = ++coreRequestId.current;
    setCoreLoading(true);
    setCoreError(false);
    fetchTrainerDashboardData()
      .then((result) => {
        if (coreRequestId.current === requestId) setData(result);
      })
      .catch((error: unknown) => {
        console.error("Failed to load trainer dashboard", error);
        if (coreRequestId.current === requestId) setCoreError(true);
      })
      .finally(() => {
        if (coreRequestId.current === requestId) setCoreLoading(false);
      });
  }

  function retryPayouts() {
    const requestId = ++payoutRequestId.current;
    setPayoutLoading(true);
    getTrainerPayouts()
      .then((result) => {
        if (payoutRequestId.current === requestId) {
          setPayouts(result);
          setPayoutError(false);
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to load trainer payout attention", error);
        if (payoutRequestId.current === requestId) setPayoutError(true);
      })
      .finally(() => {
        if (payoutRequestId.current === requestId) setPayoutLoading(false);
      });
  }

  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer width="wide">
        <PageHeader
          eyebrow="Trainer Workspace"
          title={`Welcome back, ${data?.user.name || "Trainer"}`}
          description="Pick up where you left off with your courses and teaching work."
          actions={
            <Link
              href="/trainer/courses/new"
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Create Course
            </Link>
          }
        />

        {coreLoading ? (
          <TrainerDashboardSkeleton />
        ) : coreError ? (
          <Alert variant="error" title="Your Trainer workspace could not be loaded">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>We couldn&apos;t load your dashboard information. Please try again.</p>
              <Button variant="outline" onClick={retryCoreData}>
                Try again
              </Button>
            </div>
          </Alert>
        ) : data ? (
          <TrainerDashboardContent
            courses={data.courses}
            totalCourses={data.stats.totalCourses}
            payouts={payouts}
            payoutLoading={payoutLoading}
            payoutError={payoutError}
            onRetryPayouts={retryPayouts}
          />
        ) : null}
      </PageContainer>
    </main>
  );
}
