"use client";
import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [form, setForm] = useState({ invoiceId: "", payerName: "", amount: "", method: "BANK_TRANSFER", referenceNo: "" });

  async function load() {
    const [p, inv] = await Promise.all([
      apiFetch<any[]>("/erp/payments").catch(() => []),
      apiFetch<any[]>("/erp/invoices").catch(() => []),
    ]);
    setPayments(p);
    setInvoices(inv.filter((i) => i.docType === "INVOICE" && i.status !== "PAID"));
  }

  useEffect(() => { load(); }, []);

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/payments", { method: "POST", body: JSON.stringify(form) });
    setForm({ invoiceId: "", payerName: "", amount: "", method: "BANK_TRANSFER", referenceNo: "" });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
          <CreditCard className="h-3.5 w-3.5" /> Settlements
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Payments</h1>
        <p className="text-sm text-slate-500">Record client payments against invoices and track transaction references.</p>
      </div>

      <form onSubmit={recordPayment} className="grid gap-3 rounded-xl border bg-white p-5 shadow-xs md:grid-cols-5">
        <select value={form.invoiceId} onChange={(e) => {
          const inv = invoices.find((i) => i.id === e.target.value);
          setForm({ ...form, invoiceId: e.target.value, payerName: inv ? inv.clientName : form.payerName, amount: inv ? String(inv.totalAmount) : form.amount });
        }} className="rounded-lg border p-2 text-sm">
          <option value="">Standalone Payment</option>
          {invoices.map((i) => <option key={i.id} value={i.id}>{i.number} - {i.clientName} (${i.totalAmount})</option>)}
        </select>
        <input required placeholder="Payer / Client Name" value={form.payerName} onChange={(e) => setForm({ ...form, payerName: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" required placeholder="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="rounded-lg border p-2 text-sm">
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="UPI">UPI</option>
          <option value="CARD">Card</option>
          <option value="CASH">Cash</option>
        </select>
        <div className="flex gap-2">
          <input placeholder="Ref #" value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
          <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">Save</button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Payer</th>
              <th className="p-3">Invoice</th>
              <th className="p-3">Method</th>
              <th className="p-3">Reference</th>
              <th className="p-3">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {payments.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No payments recorded yet.</td></tr>}
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="p-3 text-slate-500">{new Date(p.paidAt).toLocaleDateString()}</td>
                <td className="p-3 font-medium">{p.payerName}</td>
                <td className="p-3 font-mono text-xs">{p.invoice?.number || "-"}</td>
                <td className="p-3">{p.method}</td>
                <td className="p-3 font-mono text-xs">{p.referenceNo || "-"}</td>
                <td className="p-3 font-bold text-emerald-700">${p.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
