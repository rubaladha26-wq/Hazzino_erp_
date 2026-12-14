"use client";
import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [form, setForm] = useState({ title: "", category: "Software", amount: "", expenseDate: "", notes: "" });

  const load = () => apiFetch<any[]>("/erp/expenses").then(setExpenses).catch(() => {});
  useEffect(() => { load(); }, []);

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/expenses", { method: "POST", body: JSON.stringify(form) });
    setForm({ title: "", category: "Software", amount: "", expenseDate: "", notes: "" });
    load();
  }

  async function setStatus(id: string, status: string) {
    await apiFetch(`/erp/expenses/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
          <Wallet className="h-3.5 w-3.5" /> Outflow
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Expenses</h1>
        <p className="text-sm text-slate-500">Log operational expenses, software subscriptions, travel, and approvals.</p>
      </div>

      <form onSubmit={addExpense} className="grid gap-3 rounded-xl border bg-white p-5 shadow-xs md:grid-cols-5">
        <input required placeholder="Expense title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border p-2 text-sm">
          <option value="Software">Software</option>
          <option value="Hardware">Hardware</option>
          <option value="Travel">Travel</option>
          <option value="Office">Office</option>
          <option value="Other">Other</option>
        </select>
        <input type="number" required placeholder="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add Expense</button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Title</th>
              <th className="p-3">Category</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Date</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {expenses.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No expenses logged yet.</td></tr>}
            {expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="p-3 font-medium">{ex.title}</td>
                <td className="p-3">{ex.category}</td>
                <td className="p-3 font-semibold">${ex.amount}</td>
                <td className="p-3 text-slate-500">{new Date(ex.expenseDate).toLocaleDateString()}</td>
                <td className="p-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{ex.status}</span></td>
                <td className="p-3 flex gap-1.5">
                  {ex.status === "PENDING" && (
                    <>
                      <button onClick={() => setStatus(ex.id, "APPROVED")} className="rounded bg-emerald-600 px-2 py-1 text-xs text-white">Approve</button>
                      <button onClick={() => setStatus(ex.id, "REJECTED")} className="rounded bg-rose-600 px-2 py-1 text-xs text-white">Reject</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
