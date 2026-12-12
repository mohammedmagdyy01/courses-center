export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10" aria-busy="true">
      <p role="status" className="sr-only">Loading payment form...</p>
      <div className="mx-auto max-w-2xl animate-pulse">
        <div className="mb-6 h-7 w-48 rounded bg-slate-200" />
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="h-6 w-56 rounded bg-slate-200" />
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-12 rounded-xl bg-slate-100" />
          <div className="h-12 rounded-xl bg-slate-100" />
          <div className="h-28 rounded-xl bg-slate-100" />
          <div className="h-11 w-40 rounded-xl bg-slate-200" />
        </section>
      </div>
    </main>
  );
}
