"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getPlatformStats, PlatformStats } from "@/services/stats";

const features = [
  { title: "Courses", text: "Explore, enroll, and learn from curated content." },
  { title: "Payments", text: "Fast verification flow for enrollment payments." },
  { title: "Progress", text: "Track completion and lessons across the journey." },
  { title: "Notifications", text: "Keep students informed and motivated." },
];

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);

  useEffect(() => {
    getPlatformStats().then(setStats).catch(() => setStats(null));
  }, []);

  const statItems = [
    { label: "Learners", value: stats ? String(stats.learners) : "-" },
    { label: "Courses", value: stats ? String(stats.courses) : "-" },
    { label: "Trainers", value: stats ? String(stats.trainers) : "-" },
    { label: "Approval Time", value: stats?.approvalHours === null ? "-" : stats ? `< ${stats.approvalHours}h` : "-" },
  ];

  return (
    <main className="relative overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 bg-[linear-gradient(118deg,#10251e_0%,#17372d_55%,#25473b_100%)]" />
      <div className="absolute inset-0 opacity-20 [background-image:repeating-linear-gradient(135deg,transparent_0,transparent_48px,rgba(240,226,196,0.08)_49px,transparent_50px)]" />

      <div className="relative mx-auto flex min-h-screen max-w-7xl items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full">
          <header className="mb-12 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#cf7652] font-black text-white">
                C
              </div>
              <div>
                <p className="text-lg font-bold tracking-tight">Courses Center</p>
              </div>
            </div>

            <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
              <a href="#features" className="transition hover:text-white">Features</a>
              <a href="#overview" className="transition hover:text-white">Overview</a>
              <Link href="/login" className="transition hover:text-white">Login</Link>
            </nav>
          </header>

          <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="mb-5 inline-flex rounded-full border border-[#d99877]/50 bg-[#cf7652]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-[#efb394]">
                Smart Learning Platform
              </div>

              <h1 className="max-w-xl text-4xl font-black tracking-tight text-white md:text-6xl">
                Learn better.
                <span className="mt-2 block text-[#e6ad78]">
                  Grow faster.
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
                A modern learning platform that connects students, trainers, and admins in one
                streamlined experience for enrollment, payments, progress, and communication.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/login"
                  className="rounded-lg bg-[#cf7652] px-6 py-3 font-semibold text-white shadow-lg shadow-black/15 transition hover:bg-[#ba6242]"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg border border-[#d9e4d9]/25 bg-[#d9e4d9]/5 px-6 py-3 font-semibold text-white backdrop-blur-sm transition hover:bg-[#d9e4d9]/10"
                >
                  Create account
                </Link>
              </div>

              <div className="mt-10 grid max-w-lg gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statItems.map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-[#d9e4d9]/15 bg-[#d9e4d9]/[0.06] p-4 backdrop-blur-sm">
                    <p className="text-2xl font-black text-white">{stat.value}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-300">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="overview" className="rounded-xl border border-[#d9e4d9]/15 bg-[#d9e4d9]/[0.06] p-5 shadow-2xl backdrop-blur-xl">
              <div className="rounded-lg border border-[#d9e4d9]/15 bg-[#10251e]/70 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm uppercase tracking-[0.2em] text-slate-400">Platform</p>
                    <p className="mt-2 text-2xl font-bold text-white">Overview</p>
                  </div>
                  <div className="rounded-full bg-[#9bba8f]/15 px-2.5 py-1 text-xs font-semibold text-[#b9d1a9]">
                    Live
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  {features.map((feature, index) => (
                    <div
                      key={feature.title}
                      className="rounded-lg border border-[#d9e4d9]/10 bg-[#d9e4d9]/[0.04] p-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#9bba8f] text-sm font-bold text-[#10251e]">
                          0{index + 1}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{feature.title}</p>
                          <p className="text-sm text-slate-300">{feature.text}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
