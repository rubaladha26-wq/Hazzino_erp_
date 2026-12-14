"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function LeavesPage() {
  const [data, setData] = useState<any>({ balances: [], requests: [] });
  const [directory, setDirectory] = useState<any[]>([]);
  const [dueTasks, setDueTasks] = useState<any[]>([]);
  const [handovers, setHandovers] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ category: "CASUAL", durationType: "FULL_DAY", startDate: "", endDate: "", reason: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    apiFetch("/leaves").then(setData).catch(() => {});
    apiFetch<any[]>("/users/directory").then(setDirectory).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (form.startDate && form.endDate) {
      apiFetch<{ dueTasks: any[] }>(`/leaves/handover-check?startDate=${form.startDate}&endDate=${form.endDate}`)
        .then((res) => setDueTasks(res.dueTasks))
        .catch(() => {});
    }
  }, [form.startDate, form.endDate]);

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const handoverPayload = dueTasks.map((t) => ({ taskId: t.id, backupUserId: handovers[t.id] || "" }));
      await apiFetch("/leaves", {
        method: "POST",
        body: JSON.stringify({ ...form, handovers: handoverPayload }),
      });
      setMessage("Leave request submitted.");
      setDueTasks([]);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Leave & Handover Administration</h1>

      <div className="grid gap-3 sm:grid-cols-5">
        {data.balances.map((b: any) => (
          <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold text-slate-500">{b.category}</div>
            <div className="mt-1 text-2xl font-bold text-indigo-600">{b.allocated + b.carriedOver - b.used}</div>
            <div className="text-xs text-slate-400">Used {b.used} / {b.allocated}</div>
          </div>
        ))}
      </div>

      <form onSubmit={submitLeave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Apply for Leave</h2>
        {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        {message && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</div>}

        <div className="grid gap-3 md:grid-cols-4">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border p-2 text-sm">
            <option value="CASUAL">Casual</option>
            <option value="SICK">Sick</option>
            <option value="EARNED">Earned</option>
            <option value="COMP_OFF">Comp-Off</option>
            <option value="UNPAID">Unpaid</option>
          </select>
          <select value={form.durationType} onChange={(e) => setForm({ ...form, durationType: e.target.value })} className="rounded-lg border p-2 text-sm">
            <option value="FULL_DAY">Full Day</option>
            <option value="HALF_DAY">Half Day</option>
            <option value="MULTI_DAY">Multi Day</option>
          </select>
          <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
        </div>

        <input
          required
          placeholder="Reason for leave"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
          className="w-full rounded-lg border p-2 text-sm"
        />

        {dueTasks.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <div className="text-sm font-semibold text-amber-900">Mandatory Task Handover Required</div>
            <p className="text-xs text-amber-700">You have tasks due during this leave window. Assign a backup teammate for each:</p>
            <div className="mt-3 space-y-2">
              {dueTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{t.title}</span>
                  <select
                    required
                    value={handovers[t.id] || ""}
                    onChange={(e) => setHandovers({ ...handovers, [t.id]: e.target.value })}
                    className="rounded border bg-white p-1.5 text-sm"
                  >
                    <option value="">Select backup teammate</option>
                    {directory.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Submit Leave Request</button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">My Leave History</h2>
        <div className="space-y-2">
          {data.requests.map((r: any) => (
            <div key={r.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <div>
                <span className="font-semibold">{r.category}</span> ({new Date(r.startDate).toLocaleDateString()} - {new Date(r.endDate).toLocaleDateString()}) · {r.reason}
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">{r.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
