"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import { apiFetch } from "@/lib/api";

const GROUPS = [
  { key: "CRITICAL", title: "Critical / Overdue", desc: "Past deadline or highest escalation", box: "border-rose-200 bg-rose-50/40", badge: "bg-rose-100 text-rose-700" },
  { key: "HIGH", title: "High Priority", desc: "Due within 24 hours or escalated", box: "border-amber-200 bg-amber-50/40", badge: "bg-amber-100 text-amber-800" },
  { key: "MEDIUM", title: "Medium Priority", desc: "Due within 3 days", box: "border-sky-200 bg-sky-50/40", badge: "bg-sky-100 text-sky-700" },
  { key: "LOW", title: "Low Priority", desc: "Scheduled beyond 3 days", box: "border-slate-200 bg-white", badge: "bg-slate-100 text-slate-700" },
] as const;

export default function PrioritiesPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [error, setError] = useState("");

  const load = () => apiFetch<any[]>("/tasks/my-queue").then(setTasks).catch(() => {});
  useEffect(() => { load(); }, []);

  async function updatePriority(id: string, priority: string) {
    setError("");
    try {
      await apiFetch(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ priority }) });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
          <Flame className="h-3.5 w-3.5" /> Deadline-Driven Escalation
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Task Priorities</h1>
        <p className="text-sm text-slate-500">Tasks automatically escalate from Low → Medium (3 days) → High (24h) → Critical (Overdue).</p>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-4">
        {GROUPS.map((g) => (
          <div key={g.key} className={`rounded-xl border p-4 shadow-xs ${g.box}`}>
            <div className="text-xs font-bold uppercase text-slate-600">{g.title}</div>
            <div className="mt-1 text-2xl font-bold">{tasks.filter((t) => t.priority === g.key).length}</div>
            <div className="text-xs text-slate-500">{g.desc}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {GROUPS.map((g) => {
          const groupTasks = tasks.filter((t) => t.priority === g.key);
          return (
            <div key={g.key} className={`rounded-xl border p-5 shadow-xs ${g.box}`}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">{g.title}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${g.badge}`}>{groupTasks.length}</span>
              </div>
              <div className="space-y-2.5">
                {groupTasks.length === 0 && <div className="text-sm text-slate-400">No tasks in this priority tier.</div>}
                {groupTasks.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white p-3">
                    <div>
                      <Link href={`/dashboard/workspaces/${t.workspaceId}`} className="font-medium text-slate-900 hover:text-indigo-600">
                        {t.title}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {t.workspace?.name} · Status: {t.status} · Due {t.dueDate ? new Date(t.dueDate).toLocaleString() : "No deadline"}
                      </div>
                    </div>
                    <select
                      value={t.priority}
                      onChange={(e) => updatePriority(t.id, e.target.value)}
                      className="rounded border px-2 py-1 text-xs font-semibold"
                    >
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
