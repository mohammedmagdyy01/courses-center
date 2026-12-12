import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./utils";

export type PageContainerWidth = "narrow" | "content" | "wide" | "full";

export type PageContainerProps = ComponentPropsWithoutRef<"div"> & {
  width?: PageContainerWidth;
};

const widthClasses: Record<PageContainerWidth, string> = {
  narrow: "max-w-container-narrow",
  content: "max-w-container-content",
  wide: "max-w-container-wide",
  full: "max-w-none",
};

export function PageContainer({
  width = "content",
  className,
  ...props
}: PageContainerProps) {
  return (
    <div
      {...props}
      className={cx("mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-8", widthClasses[width], className)}
    />
  );
}

export type PageHeaderProps = {
  title: string;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cx("mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="mb-2 text-label font-semibold text-primary">{eyebrow}</p> : null}
        <h1 className="font-display text-h1 font-bold tracking-tight text-foreground">{title}</h1>
        {description ? <div className="mt-2 max-w-3xl text-text-secondary">{description}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
