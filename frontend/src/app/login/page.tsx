"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AuthPageLayout } from "@/components/auth/auth-page-layout";
import { Alert, Button, Card, Input, PageHeader } from "@/components/ui";
import { loginUser } from "@/services/auth";
import type { UserRole } from "@/types/auth";

const defaultDashboardByRole: Record<UserRole, string> = {
  USER: "/dashboard",
  TRAINER: "/trainer/dashboard",
  ADMIN: "/admin/dashboard",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await loginUser({ email, password });
      const requestedDestination = new URLSearchParams(window.location.search).get("next");
      const returnDestination = getSafeReturnDestination(requestedDestination, window.location.origin);
      router.push(
        response.user.mustChangePassword
          ? "/change-password"
          : returnDestination ?? defaultDashboardByRole[response.user.role],
      );
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageLayout>
      <Card padding="none" className="p-6 sm:p-8 lg:p-10">
        <PageHeader
          eyebrow="Your learning space"
          title="Welcome back"
          description="Sign in to continue to your Courses Center account."
          className="mb-7"
        />

        <form className="space-y-5" onSubmit={handleSubmit}>
          <Input
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />

          <div>
            <div className="relative">
              <Input
                id="password"
                label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="pe-20"
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute end-1 top-7 min-h-8 px-2 text-text-secondary hover:text-foreground"
              >
                {showPassword ? "Hide" : "Show"}
              </Button>
            </div>
          </div>

          {error ? <Alert variant="error">{error}</Alert> : null}

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={isSubmitting} className="w-full">
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="mt-7 border-t border-border pt-5 text-center text-sm text-text-secondary">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
            Create one
          </Link>
        </p>
      </Card>
    </AuthPageLayout>
  );
}

function getSafeReturnDestination(destination: string | null, origin: string): string | null {
  if (
    !destination
    || !destination.startsWith("/")
    || destination.startsWith("//")
    || /[\\\u0000-\u001f\u007f]/.test(destination)
  ) {
    return null;
  }

  try {
    const url = new URL(destination, origin);
    const authPaths = new Set(["/login", "/register", "/verify-email", "/forgot-password", "/reset-password"]);
    if (url.origin !== origin || authPaths.has(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
