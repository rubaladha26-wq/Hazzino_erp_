"use client";
import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function ActivityLogPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    apiFetch<any[]>("/reports/admin/audit-logs").then(setLogs).catch(() => {});
  }, []);

  const filtered = logs.filter((l) =>
    `${l.action} ${l.entity} ${l.actorId} ${l.metaJson || ""}`.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
            <History className="h-3.5 w-3.5" /> Audit Trail
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Activity Log</h1>
          <p className="text-sm text-slate-500">System-wide record of onboarding, role changes, finance, leave, and configuration actions.</p>
        </div>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter action or entity..."
          className="rounded-lg border bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className="p-3">Timestamp</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Entity ID</th>
              <th className="p-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-slate-400">No activity logs found.</td></tr>}
            {filtered.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="p-3 font-semibold text-slate-900">{l.action}</td>
                <td className="p-3">{l.entity}</td>
                <td className="p-3 font-mono text-slate-500">{l.entityId}</td>
                <td className="p-3 font-mono text-slate-500">{l.metaJson || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
