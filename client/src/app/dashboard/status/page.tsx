"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Kanban } from "lucide-react";
import { apiFetch } from "@/lib/api";

const STATUSES = [
  { key: "BACKLOG", label: "Backlog", accent: "border-t-slate-400" },
  { key: "TODO", label: "To Do", accent: "border-t-amber-500" },
  { key: "IN_PROGRESS", label: "In Progress", accent: "border-t-sky-500" },
  { key: "REVIEW_QA", label: "Review / QA", accent: "border-t-violet-500" },
  { key: "DONE", label: "Done", accent: "border-t-emerald-500" },
] as const;

export default function StatusBoardPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [error, setError] = useState("");

  const load = () => apiFetch<any[]>("/tasks/my-queue?includeDone=true").then(setTasks).catch(() => {});
  useEffect(() => { load(); }, []);

  async function changeStatus(id: string, status: string) {
    setError("");
    try {
      await apiFetch(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
          <Kanban className="h-3.5 w-3.5" /> Status Workflow
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Task Status Board</h1>
        <p className="text-sm text-slate-500">Track and update task progress across Backlog, To Do, In Progress, Review/QA, and Done.</p>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-5">
        {STATUSES.map((s) => (
          <div key={s.key} className={`rounded-xl border border-t-4 bg-white p-4 shadow-xs ${s.accent}`}>
            <div className="text-xs font-semibold uppercase text-slate-500">{s.label}</div>
            <div className="mt-1 text-2xl font-bold">{tasks.filter((t) => t.status === s.key).length}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        {STATUSES.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <div key={col.key} className="rounded-xl border border-slate-200 bg-slate-100/70 p-3">
              <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase text-slate-700">
                <span>{col.label}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px]">{colTasks.length}</span>
              </div>
              <div className="space-y-2.5">
                {colTasks.length === 0 && <div className="text-xs text-slate-400">No tasks</div>}
                {colTasks.map((t) => (
                  <div key={t.id} className="rounded-lg border bg-white p-3 shadow-xs">
                    <Link href={`/dashboard/workspaces/${t.workspaceId}`} className="text-sm font-semibold text-slate-900 hover:text-indigo-600">
                      {t.title}
                    </Link>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {t.workspace?.name} · Priority: <strong>{t.priority}</strong>
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) => changeStatus(t.id, e.target.value)}
                      className="mt-2 w-full rounded border px-2 py-1 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s.key} value={s.key}>{s.label}</option>
                      ))}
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
