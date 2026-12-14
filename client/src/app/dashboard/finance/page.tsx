"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Landmark } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function FinanceOverviewPage() {
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    apiFetch("/erp/finance/summary").then(setSummary).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Landmark className="h-3.5 w-3.5" /> Finance Control
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Finance Overview</h1>
          <p className="text-sm text-slate-500">Real-time company revenue, approved expenses, payroll outflow, and unpaid invoices.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/expenses" className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Expenses</Link>
          <Link href="/dashboard/invoices" className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Estimates / Invoices</Link>
          <Link href="/dashboard/payments" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Payments</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Collected Revenue</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">${(summary?.totalRevenue || 0).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Approved Expenses</div>
          <div className="mt-1 text-2xl font-bold text-rose-600">${(summary?.totalExpenses || 0).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Paid Payroll</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">${(summary?.totalPayroll || 0).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Net Balance</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600">${(summary?.netBalance || 0).toLocaleString()}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Pending Invoices</div>
          <div className="mt-1 text-2xl font-bold text-slate-800">${(summary?.pendingInvoices || 0).toLocaleString()}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="mb-3 font-semibold">Recent Payments Received</h2>
          <div className="space-y-2 text-sm">
            {(summary?.recentPayments || []).length === 0 && <div className="text-slate-400">No payments recorded yet.</div>}
            {(summary?.recentPayments || []).map((p: any) => (
              <div key={p.id} className="flex justify-between border-b pb-2">
                <span>{p.payerName} ({p.method})</span>
                <span className="font-semibold text-emerald-700">+${p.amount}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="mb-3 font-semibold">Recent Company Expenses</h2>
          <div className="space-y-2 text-sm">
            {(summary?.recentExpenses || []).length === 0 && <div className="text-slate-400">No expenses recorded yet.</div>}
            {(summary?.recentExpenses || []).map((e: any) => (
              <div key={e.id} className="flex justify-between border-b pb-2">
                <span>{e.title} ({e.category})</span>
                <span className="font-semibold text-rose-700">-${e.amount} · {e.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
