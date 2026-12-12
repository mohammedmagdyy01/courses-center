import type { ReactNode } from "react";
import { PageContainer } from "@/components/ui";

export function AuthPageLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[calc(100svh-4.25rem)] bg-background">
      <PageContainer
        width="wide"
        className="grid items-center gap-6 sm:gap-8 lg:min-h-[calc(100svh-4.25rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.85fr)] lg:gap-12 xl:gap-16"
      >
        <section className="flex min-h-56 flex-col justify-between gap-8 rounded-dialog bg-primary p-6 text-primary-foreground sm:min-h-64 sm:p-9 lg:min-h-[34rem] lg:p-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75 sm:text-sm">
              Courses Center <span aria-hidden="true">/</span> Learning platform
            </p>
            <span className="mt-7 block h-1 w-12 rounded-full bg-accent sm:mt-10" aria-hidden="true" />
            <p className="mt-6 max-w-xl font-display text-h2 font-semibold leading-tight tracking-tight sm:mt-8 sm:text-display">
              Learning has a next step.
            </p>
            <p className="mt-4 max-w-lg text-sm leading-6 text-white/80 sm:mt-5 sm:text-base sm:leading-7">
              Sign in or create an account to continue with your courses and learning progress.
            </p>
          </div>
          <p className="border-t border-white/15 pt-4 text-xs font-medium tracking-wide text-white/70 sm:pt-5 sm:text-sm">
            Learn <span aria-hidden="true">·</span> Teach <span aria-hidden="true">·</span> Grow
          </p>
        </section>

        <div className="w-full max-w-xl lg:ms-auto">{children}</div>
      </PageContainer>
    </main>
  );
}
