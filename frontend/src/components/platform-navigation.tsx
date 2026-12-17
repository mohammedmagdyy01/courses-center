"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AUTH_STATE_CHANGED_EVENT, getCurrentUser, logoutUser } from "@/services/auth";
import type { PublicUser, UserRole } from "@/types/auth";

type NavigationItem = {
  href: string;
  label: string;
  matchHrefs?: string[];
};

type PlatformNavigationProps = {
  children: ReactNode;
};

const publicAndAuthPaths = new Set([
  "/",
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/accept-admin-invite",
  "/change-password",
]);

const navigationItems: Record<UserRole, NavigationItem[]> = {
  USER: [
    { href: "/dashboard", label: "Overview" },
    { href: "/my-courses", label: "My Courses", matchHrefs: ["/learn"] },
    { href: "/progress", label: "Progress" },
    { href: "/courses", label: "Browse Courses" },
    { href: "/payments", label: "Payments" },
    { href: "/notifications", label: "Notifications" },
  ],
  TRAINER: [
    { href: "/trainer/dashboard", label: "Trainer Dashboard" },
    { href: "/trainer/courses", label: "My Courses" },
    { href: "/trainer/enrollments", label: "Students" },
    { href: "/trainer/payments", label: "Payments" },
    { href: "/trainer/payment-accounts", label: "Payment Accounts" },
  ],
  ADMIN: [
    { href: "/admin/dashboard", label: "System Dashboard" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/courses", label: "Course Publishing" },
    { href: "/admin/trainer-applications", label: "Trainer Applications" },
    { href: "/admin/categories", label: "Categories" },
    { href: "/admin/payments", label: "Payments" },
    { href: "/admin/finance", label: "Platform Finance" },
  ],
};

const roleLabels: Record<UserRole, string> = {
  USER: "Learning Space",
  TRAINER: "Teaching Studio",
  ADMIN: "Administration",
};

function isPathActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

function isItemActive(pathname: string, item: NavigationItem) {
  return [item.href, ...(item.matchHrefs ?? [])].some((href) => isPathActive(pathname, href));
}

export function PlatformNavigation({ children }: PlatformNavigationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);

  const isHomePage = pathname === "/";
  const isAuthenticatedRoute = !publicAndAuthPaths.has(pathname);
  const showLoginAction = pathname !== "/login" && pathname !== "/register";
  const sectionLabel = user ? roleLabels[user.role] : "";
  const items = user ? navigationItems[user.role] : [];
  const isWorkspaceRoute = pathname.startsWith("/admin")
    || pathname === "/trainer"
    || pathname.startsWith("/trainer/");
  const content = isAuthenticatedRoute
    ? (
      <div className="lg:pl-64">
        {isWorkspaceRoute ? <div className="mx-auto max-w-360">{children}</div> : children}
      </div>
    )
    : children;

  useEffect(() => {
    if (isHomePage) {
      return;
    }

    let authChanged = false;
    function handleAuthStateChanged(event: Event) {
      authChanged = true;
      setUser((event as CustomEvent<PublicUser | null>).detail);
      setDrawerOpen(false);
      setAuthLoaded(true);
    }

    window.addEventListener(AUTH_STATE_CHANGED_EVENT, handleAuthStateChanged);
    getCurrentUser()
      .then((currentUser) => {
        if (!authChanged) setUser(currentUser);
      })
      .catch(() => {
        if (!authChanged) setUser(null);
      })
      .finally(() => setAuthLoaded(true));

    return () => window.removeEventListener(AUTH_STATE_CHANGED_EVENT, handleAuthStateChanged);
  }, [isHomePage]);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    const drawer = drawerRef.current;
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const drawerTrigger = drawerTriggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => drawerCloseRef.current?.focus());

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawer) {
        return;
      }

      const focusableElements = Array.from(
        drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((element) => element.getClientRects().length > 0);
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (!firstElement || !lastElement) {
        event.preventDefault();
        drawer.focus();
      } else if (event.shiftKey && (document.activeElement === firstElement || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && (document.activeElement === lastElement || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) {
        setDrawerOpen(false);
      }
    }

    function closeOnHistoryNavigation() {
      setDrawerOpen(false);
    }

    const desktopQuery = window.matchMedia("(min-width: 64rem)");
    desktopQuery.addEventListener("change", closeOnDesktop);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("popstate", closeOnHistoryNavigation);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      desktopQuery.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("popstate", closeOnHistoryNavigation);
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      } else {
        drawerTrigger?.focus();
      }
    };
  }, [drawerOpen]);

  async function handleLogout() {
    await logoutUser();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {!isHomePage && (
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 shadow-[0_4px_24px_rgba(23,41,35,0.035)] backdrop-blur-xl">
          <div className="mx-auto flex h-[4.25rem] max-w-360 items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              {user && isAuthenticatedRoute && (
                <button
                  ref={drawerTriggerRef}
                  type="button"
                  aria-label={drawerOpen ? "Close navigation" : "Open navigation"}
                  aria-expanded={drawerOpen}
                  aria-controls="platform-navigation-drawer"
                  onClick={() => setDrawerOpen(true)}
                  className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
                >
                  <span className="block h-0.5 w-5 bg-current" />
                  <span className="mt-1 block h-0.5 w-5 bg-current" />
                  <span className="mt-1 block h-0.5 w-5 bg-current" />
                </button>
              )}
              <Link href="/" className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-700 text-lg font-black text-white shadow-sm shadow-cyan-900/15">C</span>
                <span className="font-bold tracking-tight text-slate-900">Courses Center</span>
              </Link>
            </div>

            <div className="flex items-center gap-3">
              {user && (
                <span className="hidden items-center gap-2 text-sm font-medium text-slate-600 sm:inline-flex">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-50 text-xs font-bold text-cyan-800">
                    {user.name.trim().charAt(0).toUpperCase()}
                  </span>
                  {user.name}
                </span>
              )}
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  Log out
                </button>
              ) : authLoaded ? (
                showLoginAction ? (
                  <Link href="/login" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-800">
                    Log in
                  </Link>
                ) : null
              ) : (
                showLoginAction ? (
                  <span className="h-9 w-16 animate-pulse rounded-lg bg-slate-100" aria-hidden="true" />
                ) : null
              )}
            </div>
          </div>
        </header>
      )}

      {user && isAuthenticatedRoute && (
        <aside className="fixed bottom-0 left-0 top-[4.25rem] z-30 hidden w-64 flex-col bg-primary-hover px-4 py-7 text-white lg:flex">
          <div className="mb-7 px-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Workspace</p>
            <p className="mt-2 text-lg font-bold tracking-tight">{sectionLabel}</p>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto" aria-label={`${sectionLabel} navigation`}>
            {items.map((item) => {
              const active = isItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-white/15 text-white shadow-sm ring-1 ring-inset ring-white/15"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
      )}

      {user && isAuthenticatedRoute && drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-950/40"
          />
          <aside
            ref={drawerRef}
            id="platform-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="platform-navigation-title"
            tabIndex={-1}
            className="relative flex h-full max-h-dvh w-72 max-w-[85vw] flex-col bg-primary-hover px-4 py-6 text-white shadow-2xl"
          >
            <div className="mb-8 flex items-center justify-between px-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Workspace</p>
                <h2 id="platform-navigation-title" className="mt-2 text-lg font-bold">{sectionLabel}</h2>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg px-3 py-2 text-xl text-white/80 hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
              >
                ×
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto" aria-label={`${sectionLabel} navigation`}>
              {items.map((item) => {
                const active = isItemActive(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-white/15 text-white ring-1 ring-inset ring-white/15"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {content}
    </>
  );
}
