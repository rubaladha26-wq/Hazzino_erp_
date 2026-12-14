"use client";
import { useEffect, useState } from "react";
import { FileSignature } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function ClientContractsPage() {
  const [contracts, setContracts] = useState<any[]>([]);
  const [form, setForm] = useState({ title: "", clientName: "", clientEmail: "", contractValue: "", startDate: "", endDate: "", documentUrl: "", notes: "" });

  const load = () => apiFetch<any[]>("/erp/contracts").then(setContracts).catch(() => {});
  useEffect(() => { load(); }, []);

  async function createContract(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/contracts", { method: "POST", body: JSON.stringify(form) });
    setForm({ title: "", clientName: "", clientEmail: "", contractValue: "", startDate: "", endDate: "", documentUrl: "", notes: "" });
    load();
  }

  async function updateStatus(id: string, status: string) {
    await apiFetch(`/erp/contracts/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          <FileSignature className="h-3.5 w-3.5" /> Agreements
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Client Contracts</h1>
        <p className="text-sm text-slate-500">Manage client retainers, project SOWs, contract values, and renewals.</p>
      </div>

      <form onSubmit={createContract} className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
        <div className="grid gap-3 md:grid-cols-4">
          <input required placeholder="Contract Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required placeholder="Client Name" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="email" placeholder="Client Email" value={form.clientEmail} onChange={(e) => setForm({ ...form, clientEmail: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="number" required placeholder="Contract Value" value={form.contractValue} onChange={(e) => setForm({ ...form, contractValue: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input placeholder="Signed PDF URL" value={form.documentUrl} onChange={(e) => setForm({ ...form, documentUrl: e.target.value })} className="rounded-lg border p-2 text-sm md:col-span-2" />
        </div>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add Client Contract</button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {contracts.length === 0 && <div className="rounded-xl border bg-white p-6 text-sm text-slate-400">No client contracts created yet.</div>}
        {contracts.map((c) => (
          <div key={c.id} className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{c.title}</h3>
                <div className="text-xs text-slate-500">{c.clientName} · {c.clientEmail || "No email"}</div>
              </div>
              <select value={c.status} onChange={(e) => updateStatus(c.id, e.target.value)} className="rounded border px-2 py-1 text-xs font-semibold">
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="TERMINATED">TERMINATED</option>
              </select>
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="font-bold text-emerald-700">${c.contractValue.toLocaleString()}</span>
              <span className="text-xs text-slate-500">
                {new Date(c.startDate).toLocaleDateString()} — {c.endDate ? new Date(c.endDate).toLocaleDateString() : "Ongoing"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
