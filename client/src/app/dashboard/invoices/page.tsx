"use client";
import { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function EstimateInvoicesPage() {
  const [list, setList] = useState<any[]>([]);
  const [form, setForm] = useState({ docType: "INVOICE", number: "INV-1001", clientName: "", clientEmail: "", subtotal: "", taxAmount: "0", dueDate: "" });

  const load = () => apiFetch<any[]>("/erp/invoices").then(setList).catch(() => {});
  useEffect(() => { load(); }, []);

  async function createDoc(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/invoices", { method: "POST", body: JSON.stringify(form) });
    setForm({ docType: "INVOICE", number: `INV-${Math.floor(1000 + Math.random() * 9000)}`, clientName: "", clientEmail: "", subtotal: "", taxAmount: "0", dueDate: "" });
    load();
  }

  async function convertToInvoice(id: string) {
    await apiFetch(`/erp/invoices/${id}`, { method: "PATCH", body: JSON.stringify({ docType: "INVOICE", status: "SENT" }) });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          <FileSpreadsheet className="h-3.5 w-3.5" /> Billing
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Estimates & Invoices</h1>
        <p className="text-sm text-slate-500">Issue client estimates, convert estimates to invoices, and track payment status.</p>
      </div>

      <form onSubmit={createDoc} className="grid gap-3 rounded-xl border bg-white p-5 shadow-xs md:grid-cols-6">
        <select value={form.docType} onChange={(e) => setForm({ ...form, docType: e.target.value })} className="rounded-lg border p-2 text-sm">
          <option value="INVOICE">INVOICE</option>
          <option value="ESTIMATE">ESTIMATE</option>
        </select>
        <input required placeholder="Number (INV-1001)" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input required placeholder="Client Name" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" required placeholder="Subtotal" value={form.subtotal} onChange={(e) => setForm({ ...form, subtotal: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <input type="number" placeholder="Tax" value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: e.target.value })} className="rounded-lg border p-2 text-sm" />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create</button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Type</th>
              <th className="p-3">Number</th>
              <th className="p-3">Client</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {list.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No estimates or invoices yet.</td></tr>}
            {list.map((d) => (
              <tr key={d.id}>
                <td className="p-3 font-semibold text-xs">{d.docType}</td>
                <td className="p-3 font-mono text-xs">{d.number}</td>
                <td className="p-3">{d.clientName}</td>
                <td className="p-3 font-bold">${d.totalAmount}</td>
                <td className="p-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{d.status}</span></td>
                <td className="p-3">
                  {d.docType === "ESTIMATE" && (
                    <button onClick={() => convertToInvoice(d.id)} className="rounded bg-indigo-600 px-2.5 py-1 text-xs text-white">
                      Convert to Invoice
                    </button>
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
