import type { ReactNode } from "react";
import { cx } from "./utils";

export type LoadingStateProps = {
  label?: string;
  className?: string;
};

export function LoadingState({ label = "Loading", className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx("flex min-h-32 items-center justify-center gap-3 text-sm text-text-secondary", className)}
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-primary border-e-transparent"
      />
      <span>{label}</span>
    </div>
  );
}

export type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <section className={cx("rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center", className)}>
      <h2 className="text-h3 font-semibold text-foreground">{title}</h2>
      {description ? <div className="mx-auto mt-2 max-w-xl text-sm text-text-secondary">{description}</div> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </section>
  );
}
