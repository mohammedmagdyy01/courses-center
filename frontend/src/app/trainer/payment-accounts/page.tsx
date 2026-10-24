"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  deleteTrainerPaymentAccount,
  getTrainerPaymentAccounts,
  saveTrainerPaymentAccount,
} from "@/services/payments";
import { TrainerPaymentAccount } from "@/types/payment";

type PaymentAccountMethod = TrainerPaymentAccount["method"];

const methodLabels: Record<PaymentAccountMethod, string> = {
  BANK_TRANSFER: "Bank transfer",
  INSTAPAY: "InstaPay",
  VODAFONE_CASH: "Vodafone Cash",
};

export default function TrainerPaymentAccountsPage() {
  const [accounts, setAccounts] = useState<TrainerPaymentAccount[]>([]);
  const [method, setMethod] = useState<PaymentAccountMethod>("BANK_TRANSFER");
  const [label, setLabel] = useState("My bank account");
  const [value, setValue] = useState("");
  const [accountName, setAccountName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTrainerPaymentAccounts()
      .then(setAccounts)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load payment accounts"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      setSaving(true);
      const account = await saveTrainerPaymentAccount({
        method,
        label: label.trim(),
        value: value.trim(),
        accountName: accountName.trim() || undefined,
        isActive: true,
      });
      setAccounts((current) => [account, ...current]);
      setValue("");
      setAccountName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save payment account");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(account: TrainerPaymentAccount) {
    if (!window.confirm(`Remove ${account.label}?`)) return;
    try {
      await deleteTrainerPaymentAccount(account.id);
      setAccounts((current) => current.filter((item) => item.id !== account.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove payment account");
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <Link href="/trainer/dashboard" className="text-sm font-medium text-cyan-700 hover:text-cyan-800">← Back to dashboard</Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-600">Payment setup</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Your payout accounts</h1>
          <p className="mt-2 text-slate-600">These details are private payout destinations shown to platform admins only. Students pay the platform directly.</p>
        </div>

        {error && <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <form onSubmit={handleSave} className="h-fit rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Add payment option</h2>
            <div className="mt-5 space-y-4">
              <select value={method} onChange={(event) => setMethod(event.target.value as PaymentAccountMethod)} className="w-full rounded-xl border border-slate-300 px-4 py-3">
                {Object.entries(methodLabels).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select>
              <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Display label" className="w-full rounded-xl border border-slate-300 px-4 py-3" required />
              <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Account number, wallet number, or handle" className="w-full rounded-xl border border-slate-300 px-4 py-3" required />
              <input value={accountName} onChange={(event) => setAccountName(event.target.value)} placeholder="Account holder name (optional)" className="w-full rounded-xl border border-slate-300 px-4 py-3" />
              <button disabled={saving} className="w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-700 disabled:opacity-50">{saving ? "Saving..." : "Save account"}</button>
            </div>
          </form>

          <section className="space-y-4">
            {loading ? <div className="rounded-2xl bg-white p-6 text-slate-500">Loading accounts...</div> : accounts.length === 0 ? <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">No payment accounts configured yet.</div> : accounts.map((account) => (
              <article key={account.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-600">{methodLabels[account.method]}</p>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">{account.label}</h2>
                    <p className="mt-2 text-xl font-semibold text-slate-900">{account.value}</p>
                    {account.accountName && <p className="mt-1 text-sm text-slate-500">{account.accountName}</p>}
                  </div>
                  <button type="button" onClick={() => handleDelete(account)} className="text-sm font-semibold text-red-600 hover:text-red-700">Remove</button>
                </div>
              </article>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
