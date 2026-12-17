"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AUTH_STATE_CHANGED_EVENT, getCurrentUser, logoutUser } from "@/services/auth";
import { PublicUser } from "@/types/auth";

type NavigationItem = {
  href: string;
  label: string;
};

type PlatformNavigationProps = {
  section?: "admin" | "trainer";
};

const sharedItems: NavigationItem[] = [
  { href: "/dashboard", label: "Overview" },
  { href: "/courses", label: "Browse Courses" },
];

const sectionItems: Record<"admin" | "trainer", NavigationItem[]> = {
  admin: [
    { href: "/admin/dashboard", label: "System Dashboard" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/courses", label: "Course Publishing" },
    { href: "/admin/trainer-applications", label: "Trainer Applications" },
    { href: "/admin/categories", label: "Categories" },
    { href: "/admin/payments", label: "Payments" },
    { href: "/admin/finance", label: "Platform Finance" },
  ],
  trainer: [
    { href: "/trainer/dashboard", label: "Trainer Dashboard" },
    { href: "/trainer/courses", label: "My Courses" },
    { href: "/trainer/enrollments", label: "Students" },
    { href: "/trainer/payments", label: "Payments" },
    { href: "/trainer/payment-accounts", label: "Payment Accounts" },
  ],
};

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

export function PlatformNavigation({ section }: PlatformNavigationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const hideNavigation = !section && (pathname === "/" || pathname.startsWith("/admin") || pathname.startsWith("/trainer"));
  const hideLoginAction = pathname === "/login" || pathname === "/register";

  useEffect(() => {
    if (hideNavigation) {
      return;
    }

    let authChanged = false;
    function handleAuthStateChanged(event: Event) {
      authChanged = true;
      setUser((event as CustomEvent<PublicUser | null>).detail);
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
  }, [hideNavigation]);

  const items = section ? sectionItems[section] : sharedItems;
  const sectionLabel = section === "admin" ? "Administration" : section === "trainer" ? "Teaching Studio" : "Learning Space";

  if (hideNavigation) {
    return null;
  }

  async function handleLogout() {
    await logoutUser();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 shadow-[0_4px_24px_rgba(23,41,35,0.035)] backdrop-blur-xl">
        <div className="mx-auto flex h-[4.25rem] max-w-360 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {section && (
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setOpen(true)}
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
              hideLoginAction ? null : (
                <Link href="/login" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-800">
                  Log in
                </Link>
              )
            ) : (
              hideLoginAction ? null : (
                <span className="h-9 w-16 animate-pulse rounded-lg bg-slate-100" aria-hidden="true" />
              )
            )}
          </div>
        </div>
      </header>

      {section && (
        <aside className="fixed bottom-0 left-0 top-[4.25rem] z-30 hidden w-64 border-r border-slate-200/80 bg-white/85 px-4 py-7 backdrop-blur-xl lg:block">
          <div className="mb-7 px-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Workspace</p>
            <p className="mt-2 text-lg font-bold tracking-tight text-slate-900">{sectionLabel}</p>
          </div>
          <nav className="space-y-1" aria-label={`${sectionLabel} navigation`}>
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive(pathname, item.href)
                    ? "bg-cyan-800 text-white shadow-sm shadow-cyan-950/10"
                    : "text-slate-600 hover:bg-cyan-50 hover:text-cyan-900"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
      )}

      {section && open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/30"
          />
          <aside className="relative h-full w-72 bg-white px-4 py-6 shadow-2xl">
            <div className="mb-8 flex items-center justify-between px-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Workspace</p>
                <p className="mt-2 text-lg font-bold text-slate-900">{sectionLabel}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-xl text-slate-500 hover:bg-slate-100" aria-label="Close navigation">×</button>
            </div>
            <nav className="space-y-1">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive(pathname, item.href) ? "bg-cyan-800 text-white" : "text-slate-600 hover:bg-cyan-50 hover:text-cyan-900"}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}

export function WorkspaceShell({ children, section }: { children: React.ReactNode; section: "admin" | "trainer" }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <PlatformNavigation section={section} />
      <div className="lg:pl-64">
        <div className="mx-auto max-w-360">{children}</div>
      </div>
    </div>
  );
}
