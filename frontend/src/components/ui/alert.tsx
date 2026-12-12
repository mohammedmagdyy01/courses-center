import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./utils";

export type AlertVariant = "success" | "warning" | "error" | "info";

export type AlertProps = Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
};

const variantClasses: Record<AlertVariant, string> = {
  success: "border-success/25 bg-success-surface text-success",
  warning: "border-warning/25 bg-warning-surface text-warning",
  error: "border-error/25 bg-error-surface text-error",
  info: "border-info/25 bg-info-surface text-info",
};

export function Alert({
  variant = "info",
  title,
  className,
  children,
  ...props
}: AlertProps) {
  const isError = variant === "error";

  return (
    <div
      {...props}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={cx(
        "rounded-card border px-4 py-3 text-sm",
        variantClasses[variant],
        className,
      )}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      <div>{children}</div>
    </div>
  );
}
