import { useId, type ComponentPropsWithoutRef } from "react";
import { cx } from "./utils";

export type InputSize = "sm" | "md" | "lg";

export type InputProps = Omit<ComponentPropsWithoutRef<"input">, "size"> & {
  label?: string;
  hint?: string;
  error?: string;
  size?: InputSize;
};

const sizeClasses: Record<InputSize, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-10 px-3.5 text-sm",
  lg: "min-h-12 px-4 text-base",
};

export function Input({
  id,
  label,
  hint,
  error,
  size = "md",
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-label font-medium text-foreground">
          {label}
          {props.required ? <span className="ms-1 text-error" aria-hidden="true">*</span> : null}
        </label>
      ) : null}
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          "block w-full rounded-control border bg-surface text-foreground placeholder:text-slate-400 transition-colors duration-fast ease-standard focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-slate-500",
          error ? "border-error" : "border-border focus:border-primary",
          sizeClasses[size],
          className,
        )}
      />
      {hint ? <p id={hintId} className="text-small text-text-secondary">{hint}</p> : null}
      {error ? <p id={errorId} className="text-small text-error" role="alert">{error}</p> : null}
    </div>
  );
}
