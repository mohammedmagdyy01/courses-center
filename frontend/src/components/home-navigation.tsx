"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AUTH_STATE_CHANGED_EVENT, getCurrentUser, logoutUser } from "@/services/auth";
import { PublicUser } from "@/types/auth";

export function HomeNavigation() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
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
  }, []);

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);

    try {
      await logoutUser();
      setUser(null);
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not log out");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="mx-auto flex h-[5.25rem] max-w-7xl items-center justify-between gap-1 px-5 sm:gap-3 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3" aria-label="Courses Center home">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-800 text-base font-black text-white shadow-lg shadow-cyan-950/15 sm:h-10 sm:w-10 sm:rounded-2xl sm:text-lg">C</span>
          <span className="whitespace-nowrap text-[0.7rem] font-bold tracking-tight text-slate-900 sm:text-lg">Courses Center</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          <Link href="/courses" className="text-sm font-medium text-slate-600 transition hover:text-cyan-800">Explore courses</Link>
          <a href="#how-it-works" className="text-sm font-medium text-slate-600 transition hover:text-cyan-800">How it works</a>
          <a href="#community" className="text-sm font-medium text-slate-600 transition hover:text-cyan-800">Our community</a>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          {user ? (
            <>
              <Link href="/dashboard" className="hidden max-w-36 truncate rounded-xl px-2 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white/80 sm:inline sm:px-3 sm:text-sm">
                {user.name}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="whitespace-nowrap rounded-xl border border-slate-200 bg-white/80 px-2 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:cursor-wait disabled:opacity-60 sm:px-4 sm:text-sm"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </>
          ) : authLoaded ? (
            <>
              <Link href="/login" className="whitespace-nowrap rounded-xl px-1.5 py-2.5 text-[0.7rem] font-semibold text-slate-700 transition hover:bg-white/80 sm:px-4 sm:text-sm">Log in</Link>
              <Link href="/register" className="whitespace-nowrap rounded-xl bg-cyan-800 px-2 py-2.5 text-[0.7rem] font-semibold text-white shadow-md shadow-cyan-950/10 transition hover:bg-cyan-900 sm:px-5 sm:text-sm">Get started</Link>
            </>
          ) : (
            <span className="h-9 w-20 animate-pulse rounded-xl bg-slate-200/70" aria-hidden="true" />
          )}
        </div>
      </header>
      {logoutError && (
        <p role="alert" className="fixed bottom-4 right-4 z-50 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-medium text-red-700 shadow-lg">
          {logoutError}
        </p>
      )}
    </>
  );
}
