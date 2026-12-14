"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ListTodo, Plus, Play, Square, Search } from "lucide-react";
import { apiFetch, getStoredUser } from "@/lib/api";

const STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "REVIEW_QA", "DONE"] as const;
const PRIORITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

export default function TasksPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [activeTimerTask, setActiveTimerTask] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    workspaceId: "",
    title: "",
    description: "",
    status: "TODO",
    priority: "AUTO",
    dueDate: "",
    estimatedHours: "2",
  });

  async function loadAll() {
    const [q, ws] = await Promise.all([
      apiFetch<any[]>("/tasks/my-queue?includeDone=true").catch(() => []),
      apiFetch<any[]>("/workspaces").catch(() => []),
    ]);
    setTasks(q);
    setWorkspaces(ws);
    if (ws[0] && !form.workspaceId) setForm((f) => ({ ...f, workspaceId: ws[0].id }));
    const running = q.find((t) => t.timeLogs?.some((l: any) => !l.endedAt));
    setActiveTimerTask(running ? running.id : null);
  }

  useEffect(() => { loadAll(); }, []);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const user = getStoredUser();
    try {
      await apiFetch("/tasks", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: form.workspaceId,
          title: form.title,
          description: form.description,
          status: form.status,
          priority: form.priority,
          dueDate: form.dueDate || null,
          estimatedHours: Number(form.estimatedHours || 0),
          assigneeIds: user ? [user.id] : [],
        }),
      });
      setForm((f) => ({ ...f, title: "", description: "", dueDate: "", estimatedHours: "2" }));
      loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function updateTask(id: string, patch: { status?: string; priority?: string }) {
    setError("");
    try {
      await apiFetch(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function toggleSubtask(subtaskId: string, isDone: boolean) {
    await apiFetch(`/tasks/subtasks/${subtaskId}`, { method: "PATCH", body: JSON.stringify({ isDone }) });
    loadAll();
  }

  async function toggleTimer(taskId: string) {
    if (activeTimerTask === taskId) {
      await apiFetch(`/tasks/${taskId}/timer/stop`, { method: "POST" });
      setActiveTimerTask(null);
    } else {
      await apiFetch(`/tasks/${taskId}/timer/start`, { method: "POST" });
      setActiveTimerTask(taskId);
    }
    loadAll();
  }

  const filtered = tasks.filter((t) =>
    `${t.title} ${t.description || ""} ${t.workspace?.name || ""}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ListTodo className="h-3.5 w-3.5" /> Task Manager
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">Create, track, log time, and manage subtasks across your assigned workspaces.</p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <form onSubmit={createTask} className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
        <h2 className="font-semibold text-slate-900">Create New Task</h2>
        <div className="grid gap-3 md:grid-cols-5">
          <select value={form.workspaceId} onChange={(e) => setForm({ ...form, workspaceId: e.target.value })} className="rounded-lg border p-2 text-sm">
            {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <input required placeholder="Task title..." value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border p-2 text-sm md:col-span-2" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-lg border p-2 text-sm">
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </select>
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-lg border p-2 text-sm">
            <option value="AUTO">Priority: Auto</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <input placeholder="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-lg border p-2 text-sm md:col-span-2" />
          <input type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <div className="flex gap-2">
            <input type="number" min="0" step="0.5" placeholder="Est hrs" value={form.estimatedHours} onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })} className="w-24 rounded-lg border p-2 text-sm" />
            <button className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
              <Plus className="h-4 w-4" /> Add Task
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3">
        {filtered.length === 0 && <div className="rounded-xl border bg-white p-6 text-center text-sm text-slate-400">No tasks found.</div>}
        {filtered.map((t) => {
          const isRunning = activeTimerTask === t.id;
          const loggedMins = (t.timeLogs || []).reduce((s: number, l: any) => s + (l.durationMinutes || 0), 0);
          return (
            <div key={t.id} className="rounded-xl border bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link href={`/dashboard/workspaces/${t.workspaceId}`} className="text-base font-semibold text-slate-900 hover:text-indigo-600">
                    {t.title}
                  </Link>
                  {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
                  <div className="mt-1 text-xs text-slate-500">
                    {t.workspace?.name} · Due: {t.dueDate ? new Date(t.dueDate).toLocaleString() : "No deadline"} · {t.estimatedHours}h est · {loggedMins}m logged
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={t.status} onChange={(e) => updateTask(t.id, { status: e.target.value })} className="rounded-lg border px-2 py-1 text-xs font-semibold">
                    {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                  </select>
                  <select value={t.priority} onChange={(e) => updateTask(t.id, { priority: e.target.value })} className="rounded-lg border px-2 py-1 text-xs font-semibold">
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <button
                    onClick={() => toggleTimer(t.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                      isRunning ? "bg-rose-600" : "bg-slate-900"
                    }`}
                  >
                    {isRunning ? <><Square className="h-3 w-3" /> Stop</> : <><Play className="h-3 w-3" /> Timer</>}
                  </button>
                </div>
              </div>

              {t.subtasks?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t pt-2.5">
                  {t.subtasks.map((st: any) => (
                    <label key={st.id} className="inline-flex items-center gap-1.5 rounded border bg-slate-50 px-2 py-1 text-xs">
                      <input type="checkbox" checked={st.isDone} onChange={(e) => toggleSubtask(st.id, e.target.checked)} />
                      <span className={st.isDone ? "line-through text-slate-400" : ""}>{st.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
