import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-900 px-4 py-10 text-white">
      <div className="w-full max-w-5xl rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-sm md:p-12">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-300">
              Courses Center
            </p>
            <h1 className="text-4xl font-black tracking-tight md:text-6xl">
              Learn better.
              <span className="mt-2 block text-cyan-300">Grow faster.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-slate-200">
              A modern learning platform where students enroll, trainers manage courses,
              admins review payments, and progress is tracked in real time.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/login"
                className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
              >
                Register
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["Courses", "Manage learning paths"],
              ["Payments", "Manual approval flow"],
              ["Progress", "Track lessons and completion"],
              ["Notifications", "Keep users informed"],
            ].map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-slate-900/40 p-5">
                <p className="text-lg font-bold text-white">{title}</p>
                <p className="mt-2 text-sm text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
