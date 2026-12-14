"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AuthPageLayout } from "@/components/auth/auth-page-layout";
import { Alert, Button, Card, Input, PageHeader } from "@/components/ui";
import { registerUser } from "@/services/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setDuplicateEmail(false);
    setVerificationRequired(false);
    setIsSubmitting(true);

    try {
      const response = await registerUser({ name, email, password });
      if (response.emailVerificationRequired) {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        router.push("/login");
      }
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Registration failed";
      const isDuplicateEmail = message === "Email is already registered";
      const needsVerification =
        message.includes("Account was created") ||
        message.includes("verification email") ||
        message.includes("verification code");

      setDuplicateEmail(isDuplicateEmail);
      setVerificationRequired(needsVerification);
      setError(isDuplicateEmail
        ? "Email is already registered. Please sign in instead."
        : message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageLayout>
      <Card padding="none" className="p-6 sm:p-8 lg:p-10">
        <PageHeader
          eyebrow="Get started"
          title="Create your account"
          description="Set up your Courses Center account to get started."
          className="mb-7"
        />

        <form className="space-y-5" onSubmit={handleSubmit}>
          <Input
            id="name"
            label="Full name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            required
          />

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

          <div className="relative">
            <Input
              id="password"
              label="Password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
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

          {error ? (
            <Alert variant="error">
              {error}
              {duplicateEmail ? (
                <Link
                  href="/login"
                  className="mt-2 block font-semibold underline underline-offset-4"
                >
                  Sign in
                </Link>
              ) : verificationRequired ? (
                <Link
                  href={`/verify-email?email=${encodeURIComponent(email)}`}
                  className="mt-2 block font-semibold underline underline-offset-4"
                >
                  Continue to email verification or request a new code
                </Link>
              ) : null}
            </Alert>
          ) : null}

          <Button type="submit" loading={isSubmitting} className="w-full">
            {isSubmitting ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-7 border-t border-border pt-5 text-center text-sm text-text-secondary">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </AuthPageLayout>
  );
}
