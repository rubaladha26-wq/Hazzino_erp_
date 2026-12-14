"use client";
import { useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function PayslipsPage() {
  const [payslips, setPayslips] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ userId: "", month: "2026-12", basicPay: "50000", allowances: "5000", deductions: "2000", status: "DRAFT" });

  async function load() {
    const [slips, dir] = await Promise.all([
      apiFetch<any[]>("/erp/payslips").catch(() => []),
      apiFetch<any[]>("/users/directory").catch(() => []),
    ]);
    setPayslips(slips);
    setUsers(dir);
    if (dir[0] && !form.userId) setForm((f) => ({ ...f, userId: dir[0].id }));
  }

  useEffect(() => { load(); }, []);

  async function createPayslip(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/payslips", { method: "POST", body: JSON.stringify(form) });
    load();
  }

  async function markPaid(id: string) {
    await apiFetch(`/erp/payslips/${id}`, { method: "PATCH", body: JSON.stringify({ status: "PAID" }) });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
          <Receipt className="h-3.5 w-3.5" /> Payroll
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Payslips</h1>
        <p className="text-sm text-slate-500">Generate monthly salary slips, manage deductions, and mark payouts.</p>
      </div>

      <form onSubmit={createPayslip} className="grid gap-3 rounded-xl border bg-white p-5 shadow-xs md:grid-cols-6">
        <select value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} className="rounded-lg border p-2 text-sm">
          {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
        </select>
        <input type="month" required value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" required placeholder="Basic Pay" value={form.basicPay} onChange={(e) => setForm({ ...form, basicPay: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" placeholder="Allowances" value={form.allowances} onChange={(e) => setForm({ ...form, allowances: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" placeholder="Deductions" value={form.deductions} onChange={(e) => setForm({ ...form, deductions: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Generate Slip</button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Employee</th>
              <th className="p-3">Month</th>
              <th className="p-3">Basic</th>
              <th className="p-3">Allowances</th>
              <th className="p-3">Deductions</th>
              <th className="p-3">Net Pay</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {payslips.length === 0 && <tr><td colSpan={8} className="p-4 text-center text-slate-400">No payslips generated yet.</td></tr>}
            {payslips.map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-medium">{p.user?.fullName}</td>
                <td className="p-3">{p.month}</td>
                <td className="p-3">{p.basicPay}</td>
                <td className="p-3 text-emerald-700">+{p.allowances}</td>
                <td className="p-3 text-rose-700">-{p.deductions}</td>
                <td className="p-3 font-bold">{p.netPay}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.status === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                    {p.status}
                  </span>
                </td>
                <td className="p-3">
                  {p.status !== "PAID" && (
                    <button onClick={() => markPaid(p.id)} className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">Mark Paid</button>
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
