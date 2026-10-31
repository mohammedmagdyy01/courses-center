"use client";

import Link from "next/link";
import { HomeNavigation } from "@/components/home-navigation";

const platformPillars = [
  { title: "Discover", text: "Find your next course" },
  { title: "Learn", text: "Build skills at your pace" },
  { title: "Progress", text: "Keep track as you go" },
  { title: "Teach", text: "Share what you know" },
];

const features = [
  {
    number: "01",
    title: "Learn at your pace",
    text: "Find focused courses and keep your learning organized in one place.",
  },
  {
    number: "02",
    title: "See your progress",
    text: "Pick up where you left off and keep every completed lesson in view.",
  },
  {
    number: "03",
    title: "Teach with confidence",
    text: "Build courses, support your students, and follow your earnings.",
  },
];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <path d="M4.167 10h11.666M10 4.167 15.833 10 10 15.833" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
      <path d="m12 2 1.75 7.25L21 11l-7.25 1.75L12 20l-1.75-7.25L3 11l7.25-1.75L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m19 16 .75 2.25L22 19l-2.25.75L19 22l-.75-2.25L16 19l2.25-.75L19 16Z" fill="currentColor" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <main className="overflow-hidden">
      <div className="relative isolate bg-[#f7f8f4]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-48 -top-56 h-[34rem] w-[34rem] rounded-full bg-cyan-100/60 blur-3xl" />
          <div className="absolute -right-52 top-24 h-[32rem] w-[32rem] rounded-full bg-violet-100/55 blur-3xl" />
        </div>

        <HomeNavigation />

        <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-28 lg:pt-16">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-200/80 bg-white/75 px-3.5 py-2 text-sm font-semibold text-cyan-900 shadow-sm shadow-cyan-950/5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-100 text-cyan-800"><SparkIcon /></span>
              Make room for what&apos;s next
            </div>

            <h1 className="max-w-[12ch] text-5xl font-black leading-[1.04] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-7xl">
              Learn a skill.
              <span className="mt-2 block text-cyan-800">Change your story.</span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Find a course that moves you forward, learn from people who know their craft, and keep your progress in one clear place.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/courses" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-800 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-950/15 transition hover:-translate-y-0.5 hover:bg-cyan-900">
                Explore courses <ArrowIcon />
              </Link>
              <Link href="/trainer-application" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white/80 px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-cyan-200 hover:bg-white hover:text-cyan-900">
                Become a trainer
              </Link>
            </div>

            <div className="mt-10 flex items-center gap-3 text-sm text-slate-600">
              <div className="flex -space-x-2" aria-hidden="true">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f8f4] bg-violet-200 text-xs font-bold text-violet-900">L</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f8f4] bg-cyan-200 text-xs font-bold text-cyan-900">T</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f7f8f4] bg-amber-200 text-xs font-bold text-amber-900">C</span>
              </div>
              <span>A learning space for learners and trainers</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
            <div aria-hidden="true" className="absolute -right-5 -top-7 h-24 w-24 rounded-[2rem] border border-violet-200/80 bg-violet-100/60 rotate-12 sm:-right-8 sm:-top-8" />
            <div aria-hidden="true" className="absolute -bottom-7 -left-5 h-24 w-24 rounded-[2rem] border border-cyan-200/80 bg-cyan-100/70 -rotate-12 sm:-bottom-9 sm:-left-8" />

            <div className="relative rounded-[2rem] border border-white/80 bg-white/80 p-3 shadow-[0_32px_90px_-40px_rgba(20,54,41,0.3)] backdrop-blur-xl sm:p-5">
              <div className="overflow-hidden rounded-[1.5rem] bg-[#173b30] p-5 text-white sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Your learning space</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Built around you.</h2>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-cyan-100"><SparkIcon /></span>
                </div>

                <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.07] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#df9871] text-lg font-black text-[#422519]">01</span>
                      <div>
                        <p className="font-semibold text-white">Choose your next step</p>
                        <p className="mt-1 text-sm text-cyan-100/75">Explore courses that fit your goals</p>
                      </div>
                    </div>
                    <ArrowIcon />
                  </div>
                  <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-2/3 rounded-full bg-cyan-300" />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-100/65">For learners</span>
                    <p className="mt-2 text-sm font-semibold">Learn at your pace</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-100/65">For trainers</span>
                    <p className="mt-2 text-sm font-semibold">Share what you know</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section id="community" className="border-y border-slate-200/70 bg-white/75">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-5 py-6 sm:px-8 md:grid-cols-4 md:py-8">
          {platformPillars.map((pillar) => (
            <div key={pillar.title} className="rounded-2xl px-3 py-3 text-center sm:px-6">
              <p className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{pillar.title}</p>
              <p className="mt-1.5 text-sm text-slate-500">{pillar.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-700">A clearer way to grow</p>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Everything you need to keep moving.</h2>
          <p className="mt-4 text-base leading-7 text-slate-600">A straightforward experience for discovering courses, building skills, and sharing what you know.</p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.number} className="group rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-1 hover:border-cyan-200 hover:shadow-xl hover:shadow-cyan-950/[0.06] sm:p-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-sm font-black text-cyan-800 transition group-hover:bg-cyan-800 group-hover:text-white">{feature.number}</span>
              <h3 className="mt-6 text-xl font-bold tracking-tight text-slate-900">{feature.title}</h3>
              <p className="mt-3 leading-7 text-slate-600">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-[2rem] bg-cyan-900 px-6 py-9 text-white sm:px-10 sm:py-11 lg:flex-row lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-cyan-200">Your next chapter starts here</p>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">Ready to find your next course?</h2>
          </div>
          <Link href="/courses" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-cyan-950 transition hover:bg-cyan-50">
            Browse the catalog <ArrowIcon />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200/80 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-semibold text-slate-700">Courses Center</span>
          <span>Learn something that moves you forward.</span>
        </div>
      </footer>
    </main>
  );
}
