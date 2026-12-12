export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8" aria-busy="true">
      <p role="status" className="sr-only">Loading course player...</p>
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="space-y-3">
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="h-8 w-64 max-w-full rounded bg-slate-200" />
          </div>
          <div className="h-10 w-36 rounded-xl bg-slate-200" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <div className="h-4 w-20 rounded bg-slate-200" />
            <div className="h-11 rounded-xl bg-slate-100" />
            <div className="h-11 rounded-xl bg-slate-100" />
            <div className="h-11 rounded-xl bg-slate-100" />
          </aside>
          <section className="space-y-4">
            <div className="aspect-video rounded-2xl bg-slate-200" />
            <div className="h-5 w-2/3 rounded bg-slate-200" />
            <div className="h-4 w-1/2 rounded bg-slate-200" />
          </section>
        </div>
      </div>
    </main>
  );
}
