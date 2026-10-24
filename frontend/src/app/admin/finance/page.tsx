"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { getAdminUsers } from "@/services/admin";
import {
  createPlatformPaymentAccount,
  deletePlatformPaymentAccount,
  getAdminTrainerPaymentAccounts,
  getPlatformCommission,
  getPlatformPaymentAccounts,
  getTrainerBalance,
  getTrainerPayouts,
  recordTrainerPayout,
  resolveTrainerPayoutDispute,
  setPlatformCommission,
  updatePlatformPaymentAccount,
} from "@/services/payments";
import { AdminUser } from "@/types/admin";
import { PlatformPaymentAccount, TrainerPaymentAccount, TrainerPayout } from "@/types/payment";
import { formatEgp } from "@/lib/currency";

const methods = [
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "INSTAPAY", label: "InstaPay" },
  { value: "VODAFONE_CASH", label: "Vodafone Cash" },
] as const;

function money(value: number | string) {
  return formatEgp(value);
}

export default function AdminFinancePage() {
  const [accounts, setAccounts] = useState<PlatformPaymentAccount[]>([]);
  const [trainers, setTrainers] = useState<AdminUser[]>([]);
  const [trainerAccounts, setTrainerAccounts] = useState<TrainerPaymentAccount[]>([]);
  const [payouts, setPayouts] = useState<TrainerPayout[]>([]);
  const [commission, setCommission] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [balance, setBalance] = useState(0);
  const [method, setMethod] = useState<(typeof methods)[number]["value"]>("BANK_TRANSFER");
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [accountName, setAccountName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [payoutAccountId, setPayoutAccountId] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([
      getPlatformPaymentAccounts(),
      getPlatformCommission(),
      getAdminUsers({ page: 1, pageSize: 100, search: "" }),
      getTrainerPayouts(),
    ])
      .then(([accountList, commissionData, trainerList, payoutList]) => {
        setAccounts(accountList);
        setCommission(commissionData.commissionPercent === null ? "" : String(commissionData.commissionPercent));
        setTrainers(trainerList.users.filter((user) => user.role === "TRAINER"));
        setPayouts(payoutList);
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load platform finance"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!trainerId) return;

    Promise.all([getAdminTrainerPaymentAccounts(trainerId), getTrainerBalance(trainerId)])
      .then(([accountsForTrainer, balanceData]) => {
        setTrainerAccounts(accountsForTrainer);
        setBalance(balanceData.availableBalance);
        setPayoutAccountId(accountsForTrainer[0]?.id ?? "");
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Could not load trainer payout details"));
  }, [trainerId]);

  function handleTrainerSelection(nextTrainerId: string) {
    setTrainerId(nextTrainerId);
    setTrainerAccounts([]);
    setBalance(0);
    setPayoutAccountId("");
  }

  async function handleAddPlatformAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const account = await createPlatformPaymentAccount({
        method,
        label: label.trim(),
        value: value.trim(),
        accountName: accountName.trim() || null,
        instructions: instructions.trim() || null,
        isActive: true,
      });
      setAccounts((current) => [account, ...current]);
      setLabel("");
      setValue("");
      setAccountName("");
      setInstructions("");
      setNotice("Platform collection account added.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add collection account");
    } finally {
      setSaving(false);
    }
  }

  async function handleCommission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await setPlatformCommission(Number(commission));
      setCommission(String(saved.commissionPercent));
      setNotice("Commission setting saved. New payments will snapshot this rate.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save commission");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAccount(account: PlatformPaymentAccount) {
    try {
      const updated = await updatePlatformPaymentAccount(account.id, { isActive: !account.isActive });
      setAccounts((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update collection account");
    }
  }

  async function removeAccount(account: PlatformPaymentAccount) {
    if (!window.confirm(`Remove ${account.label}? Past payment records will remain unchanged.`)) return;
    try {
      await deletePlatformPaymentAccount(account.id);
      setAccounts((current) => current.filter((item) => item.id !== account.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not remove collection account");
    }
  }

  async function handleRecordPayout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trainerId || !payoutAccountId) return;
    setSaving(true);
    setError("");
    try {
      const payout = await recordTrainerPayout({
        trainerId,
        payoutAccountId,
        amount: Number(payoutAmount),
        transferReference: transferReference.trim(),
        note: payoutNote.trim() || undefined,
      });
      setPayouts((current) => [payout, ...current]);
      setPayoutAmount("");
      setTransferReference("");
      setPayoutNote("");
      const nextBalance = await getTrainerBalance(trainerId);
      setBalance(nextBalance.availableBalance);
      setNotice("Transfer recorded. The trainer has been asked to confirm receipt.");
    } catch (payoutError) {
      setError(payoutError instanceof Error ? payoutError.message : "Could not record trainer payout");
    } finally {
      setSaving(false);
    }
  }

  async function handleResolveDispute(payout: TrainerPayout, resolution: "CONFIRMED" | "CANCELLED") {
    const resolutionNote = window.prompt(
      resolution === "CONFIRMED"
        ? "Explain how you verified that the transfer reached the trainer."
        : "Explain why this payout is cancelled and the reserved balance should be released.",
    );
    if (!resolutionNote?.trim()) return;

    setSaving(true);
    setError("");
    try {
      const updated = await resolveTrainerPayoutDispute(payout.id, { resolution, resolutionNote: resolutionNote.trim() });
      setPayouts((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(resolution === "CONFIRMED" ? "Dispute resolved: receipt marked confirmed." : "Dispute resolved: payout cancelled and balance released.");
      if (trainerId === payout.trainerId) {
        const nextBalance = await getTrainerBalance(trainerId);
        setBalance(nextBalance.availableBalance);
      }
    } catch (resolveError) {
      setError(resolveError instanceof Error ? resolveError.message : "Could not resolve payout dispute");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="min-h-screen bg-slate-100 p-8 text-slate-600">Loading finance...</main>;

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/admin/dashboard" className="text-sm font-medium text-emerald-800 hover:underline">Back to dashboard</Link>
        <div className="mt-3 mb-7">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-800">Platform operations</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Finance and payouts</h1>
        </div>

        {error && <div role="alert" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</div>}

        <section className="mb-8 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Platform collection accounts</h2>
            <p className="mt-1 text-sm text-slate-600">Active accounts are shown to students at checkout.</p>
            <form onSubmit={handleAddPlatformAccount} className="mt-5 grid gap-3 sm:grid-cols-2">
              <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)} className="rounded-md border border-slate-300 px-3 py-2">
                {methods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Display name" required className="rounded-md border border-slate-300 px-3 py-2" />
              <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Account, number, or handle" required className="rounded-md border border-slate-300 px-3 py-2" />
              <input value={accountName} onChange={(event) => setAccountName(event.target.value)} placeholder="Account holder" className="rounded-md border border-slate-300 px-3 py-2" />
              <input value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Transfer instructions (optional)" className="rounded-md border border-slate-300 px-3 py-2 sm:col-span-2" />
              <button disabled={saving} className="w-fit rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">Add collection account</button>
            </form>
            <div className="mt-6 divide-y divide-slate-100">
              {accounts.map((account) => (
                <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-semibold text-slate-900">{account.label} <span className="text-xs font-normal text-slate-500">{account.method}</span></p>
                    <p className="mt-1 text-sm text-slate-600">{account.value}{account.accountName ? ` · ${account.accountName}` : ""}</p>
                    <p className="mt-1 text-xs text-slate-500">{account.isActive ? "Active · visible to students" : "Inactive · hidden from students"}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void toggleAccount(account)} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700">{account.isActive ? "Deactivate" : "Activate"}</button>
                    <button type="button" onClick={() => void removeAccount(account)} className="rounded-md border border-rose-300 px-3 py-1.5 text-sm text-rose-800">Remove</button>
                  </div>
                </article>
              ))}
              {accounts.length === 0 && <p className="py-5 text-sm text-amber-800">Add at least one platform account before accepting payments.</p>}
            </div>
          </div>

          <form onSubmit={handleCommission} className="h-fit rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">Platform commission</h2>
            <p className="mt-1 text-sm text-slate-600">Course and payout values are in EGP. The rate is snapshotted on each payment when it is submitted.</p>
            <label htmlFor="commission" className="mt-5 mb-1.5 block text-sm font-medium text-slate-700">Commission percent</label>
            <div className="flex gap-2">
              <input id="commission" type="number" min="0" max="100" step="0.01" value={commission} onChange={(event) => setCommission(event.target.value)} required className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2" />
              <span className="flex items-center px-2 text-slate-500">%</span>
            </div>
            <button disabled={saving} className="mt-4 rounded-md bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50">Save commission</button>
          </form>
        </section>

        <section className="mb-8 rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Record trainer payout</h2>
          <p className="mt-1 text-sm text-slate-600">First transfer funds outside the platform, then record the sent transfer here. The amount stays reserved until the trainer confirms receipt.</p>
          <div className="mt-5 grid gap-3 md:grid-cols-4">
            <select value={trainerId} onChange={(event) => handleTrainerSelection(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2">
              <option value="">Select trainer</option>
              {trainers.map((trainer) => <option key={trainer.id} value={trainer.id}>{trainer.name} · {trainer.email}</option>)}
            </select>
            <p className="flex items-center rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">Available: {money(balance)}</p>
            <select value={payoutAccountId} onChange={(event) => setPayoutAccountId(event.target.value)} disabled={!trainerAccounts.length} className="rounded-md border border-slate-300 px-3 py-2">
              <option value="">Select trainer payout account</option>
              {trainerAccounts.map((account) => <option key={account.id} value={account.id}>{account.label} · {account.value}</option>)}
            </select>
            <form id="record-payout-form" onSubmit={handleRecordPayout} className="contents">
              <input type="number" min="0.01" max={balance} step="0.01" value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} placeholder="Amount" required disabled={!trainerId} className="rounded-md border border-slate-300 px-3 py-2" />
              <input value={transferReference} onChange={(event) => setTransferReference(event.target.value)} placeholder="Transfer reference" required disabled={!trainerId} className="rounded-md border border-slate-300 px-3 py-2" />
              <input value={payoutNote} onChange={(event) => setPayoutNote(event.target.value)} placeholder="Note (optional)" disabled={!trainerId} className="rounded-md border border-slate-300 px-3 py-2" />
              <button disabled={saving || !trainerId || !payoutAccountId} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">{saving ? "Recording..." : "Record payout"}</button>
            </form>
          </div>
          {trainerId && trainerAccounts.length === 0 && <p className="mt-3 text-sm text-amber-800">This trainer has not added a payout account yet.</p>}
        </section>

        <section className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Payout ledger</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-190 text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500"><tr><th className="py-3 pr-4">Trainer</th><th className="py-3 pr-4">Amount</th><th className="py-3 pr-4">Destination</th><th className="py-3 pr-4">Transfer reference</th><th className="py-3 pr-4">Status</th><th className="py-3 pr-4">Recorded</th><th className="py-3">Admin</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className="py-3 pr-4">{payout.trainer.name}</td>
                    <td className="py-3 pr-4 font-semibold">{money(payout.amount)}</td>
                    <td className="py-3 pr-4">{payout.payoutAccountLabel} · {payout.payoutMethod}<br />{payout.payoutDestination}</td>
                    <td className="py-3 pr-4">{payout.transferReference}</td>
                    <td className="py-3 pr-4">
                      <span className={payout.status === "CONFIRMED" ? "font-medium text-emerald-700" : payout.status === "CANCELLED" ? "font-medium text-slate-600" : payout.status === "DISPUTED" ? "font-medium text-rose-800" : "font-medium text-amber-800"}>
                        {payout.status === "CONFIRMED" ? payout.resolvedBy ? "Admin verified receipt" : "Trainer confirmed receipt" : payout.status === "CANCELLED" ? "Cancelled" : payout.status === "DISPUTED" ? "Disputed" : "Awaiting trainer confirmation"}
                      </span>
                      {payout.disputeNote && <p className="mt-1 max-w-52 text-xs text-rose-800">Trainer: {payout.disputeNote}</p>}
                      {payout.resolutionNote && <p className="mt-1 max-w-52 text-xs text-slate-600">Resolution: {payout.resolutionNote}</p>}
                      {payout.trainerConfirmedAt && <p className="mt-1 text-xs text-slate-500">{new Date(payout.trainerConfirmedAt).toLocaleDateString()}</p>}
                      {payout.resolvedBy && <p className="mt-1 text-xs text-slate-500">Resolved by {payout.resolvedBy.name}</p>}
                      {payout.status === "DISPUTED" && (
                        <div className="mt-2 flex flex-col gap-1">
                          <button type="button" disabled={saving} onClick={() => void handleResolveDispute(payout, "CONFIRMED")} className="rounded border border-emerald-300 px-2 py-1 text-xs text-emerald-800 disabled:opacity-50">Confirm transfer verified</button>
                          <button type="button" disabled={saving} onClick={() => void handleResolveDispute(payout, "CANCELLED")} className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-800 disabled:opacity-50">Cancel and release balance</button>
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">{new Date(payout.paidAt).toLocaleDateString()}</td>
                    <td className="py-3">{payout.reviewedBy?.name ?? "-"}</td>
                  </tr>
                ))}
                {payouts.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-slate-500">No trainer payouts recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
