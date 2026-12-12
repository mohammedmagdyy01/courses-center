import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./utils";

export type CardPadding = "none" | "sm" | "md" | "lg";

export type CardProps = ComponentPropsWithoutRef<"div"> & {
  padding?: CardPadding;
  muted?: boolean;
};

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function Card({
  padding = "md",
  muted = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={cx(
        "rounded-card border border-border shadow-card",
        muted ? "bg-surface-muted" : "bg-surface",
        paddingClasses[padding],
        className,
      )}
    />
  );
}
