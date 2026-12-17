"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { Alert, LoadingState, PageContainer } from "@/components/ui";
import { getCurrentUser } from "@/services/auth";
import { getEnrollments } from "@/services/enrollments";
import { getNotifications } from "@/services/notifications";
import { getProgress } from "@/services/progress";
import type { PublicUser } from "@/types/auth";
import type { Enrollment } from "@/types/enrollment";
import type { Notification } from "@/types/notification";
import type { ProgressItem } from "@/types/progress";
import { StudentDashboard } from "./components/student-dashboard";

type ResourceState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function loadResource<T>(
  request: () => Promise<T>,
  setResource: Dispatch<SetStateAction<ResourceState<T>>>,
  isCurrent: () => boolean = () => true,
) {
  void request().then(
    (data) => {
      if (isCurrent()) setResource({ data, error: null, loading: false });
    },
    (error: unknown) => {
      if (isCurrent()) {
        setResource({
          data: null,
          error: errorMessage(error, "Unable to load this section."),
          loading: false,
        });
      }
    },
  );
}

function retryResource<T>(
  request: () => Promise<T>,
  setResource: Dispatch<SetStateAction<ResourceState<T>>>,
) {
  setResource((current) => ({ ...current, error: null, loading: true }));
  loadResource(request, setResource);
}

const initialResource = { data: null, error: null, loading: true };

export default function DashboardPage() {
  const router = useRouter();
  const [userResource, setUserResource] = useState<ResourceState<PublicUser>>(initialResource);
  const [enrollmentsResource, setEnrollmentsResource] = useState<ResourceState<Enrollment[]>>(initialResource);
  const [progressResource, setProgressResource] = useState<ResourceState<ProgressItem[]>>(initialResource);
  const [notificationsResource, setNotificationsResource] = useState<ResourceState<Notification[]>>(initialResource);

  useEffect(() => {
    let active = true;
    loadResource(getCurrentUser, setUserResource, () => active);
    return () => {
      active = false;
    };
  }, []);

  const user = userResource.data;

  useEffect(() => {
    if (!user) return;

    if (user.mustChangePassword) {
      router.replace("/change-password");
    } else if (user.role === "TRAINER") {
      router.replace("/trainer/dashboard");
    } else if (user.role === "ADMIN") {
      router.replace("/admin/dashboard");
    }
  }, [router, user]);

  useEffect(() => {
    if (user?.role !== "USER") return;

    let active = true;
    loadResource(getEnrollments, setEnrollmentsResource, () => active);
    loadResource(getProgress, setProgressResource, () => active);
    loadResource(getNotifications, setNotificationsResource, () => active);

    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  if (userResource.loading) {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <LoadingState label="Loading dashboard..." className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  if (userResource.error || !user) {
    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="narrow" className="flex min-h-[60vh] items-center">
          <Alert variant="error" title="Dashboard unavailable">
            <p>{userResource.error || "Your session could not be loaded."}</p>
            <div className="mt-4 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => retryResource(getCurrentUser, setUserResource)}
                className="font-semibold underline underline-offset-4"
              >
                Try again
              </button>
              <Link href="/login" className="font-semibold underline underline-offset-4">
                Go to login
              </Link>
            </div>
          </Alert>
        </PageContainer>
      </main>
    );
  }

  if (user.mustChangePassword || user.role !== "USER") {
    const label = user.mustChangePassword
      ? "Opening password change..."
      : `Opening your ${user.role === "TRAINER" ? "Trainer" : "Admin"} workspace...`;

    return (
      <main className="min-h-[calc(100svh-4.25rem)] bg-background">
        <PageContainer width="content">
          <LoadingState label={label} className="min-h-[60vh]" />
        </PageContainer>
      </main>
    );
  }

  return (
    <StudentDashboard
      user={user}
      enrollments={enrollmentsResource}
      progress={progressResource}
      notifications={notificationsResource}
      retryEnrollments={() => retryResource(getEnrollments, setEnrollmentsResource)}
      retryProgress={() => retryResource(getProgress, setProgressResource)}
      retryNotifications={() => retryResource(getNotifications, setNotificationsResource)}
    />
  );
}
