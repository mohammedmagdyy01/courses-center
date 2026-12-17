import Link from "next/link";
import { Alert, Badge, Card } from "@/components/ui";
import type { Enrollment } from "@/types/enrollment";

type PaymentAttentionProps = {
  enrollments: Enrollment[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
};

function needsPaymentAction(enrollment: Enrollment) {
  if (enrollment.status !== "PENDING_PAYMENT") return false;
  const latestPayment = enrollment.payments[0];
  return !latestPayment || latestPayment.status === "REJECTED";
}

export function PaymentAttention({
  enrollments,
  loading,
  error,
  onRetry,
}: PaymentAttentionProps) {
  if (loading) return null;

  if (error) {
    return (
      <Alert variant="error" title="Payment actions could not be checked">
        <p>{error}</p>
        <button type="button" onClick={onRetry} className="mt-3 font-semibold underline underline-offset-4">
          Try again
        </button>
      </Alert>
    );
  }

  const actionableEnrollments = enrollments?.filter(needsPaymentAction) ?? [];
  if (actionableEnrollments.length === 0) return null;

  return (
    <section aria-labelledby="payment-attention-title">
      <div className="mb-3">
        <p className="text-label font-semibold text-accent">Action needed</p>
        <h2 id="payment-attention-title" className="mt-1 text-h3 font-semibold text-foreground">
          Payment attention
        </h2>
      </div>
      <div className="space-y-3">
        {actionableEnrollments.slice(0, 3).map((enrollment) => {
          const rejected = enrollment.payments[0]?.status === "REJECTED";
          return (
            <Card key={enrollment.id} padding="md" className="flex flex-col gap-4 border-accent/30 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={rejected ? "error" : "warning"}>
                    {rejected ? "Payment rejected" : "Payment not submitted"}
                  </Badge>
                </div>
                <p className="mt-2 font-semibold text-foreground">{enrollment.course.title}</p>
                <p className="mt-1 text-sm text-text-secondary">
                  {rejected
                    ? "Your last payment was rejected. Submit payment again to continue."
                    : "Complete payment to activate this enrollment."}
                </p>
              </div>
              <Link
                href={`/payments/new/${enrollment.id}`}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {rejected ? "Try payment again" : "Submit payment"}
              </Link>
            </Card>
          );
        })}
        {actionableEnrollments.length > 3 && (
          <p className="text-sm text-text-secondary">
            {actionableEnrollments.length - 3} more payment actions are available in{" "}
            <Link href="/my-courses" className="font-semibold text-primary hover:underline hover:underline-offset-4">
              My Courses
            </Link>.
          </p>
        )}
      </div>
    </section>
  );
}
