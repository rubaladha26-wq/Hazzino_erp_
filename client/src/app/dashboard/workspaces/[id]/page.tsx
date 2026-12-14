"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch, getStoredUser } from "@/lib/api";

const COLUMNS = ["BACKLOG", "TODO", "IN_PROGRESS", "REVIEW_QA", "DONE"] as const;

export default function WorkspaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [workspace, setWorkspace] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [view, setView] = useState<"kanban" | "list" | "calendar" | "wiki">("kanban");
  const [newTask, setNewTask] = useState({ title: "", dueDate: "", estimatedHours: "4", assigneeId: "" });
  const [shareUrl, setShareUrl] = useState("");
  const [activeTimerTask, setActiveTimerTask] = useState<string | null>(null);
  const [error, setError] = useState("");
  const user = getStoredUser();

  async function loadAll() {
    const [ws, t] = await Promise.all([apiFetch(`/workspaces/${id}`), apiFetch<any[]>(`/tasks/workspace/${id}`)]);
    setWorkspace(ws);
    setTasks(t);
  }

  useEffect(() => { loadAll(); }, [id]);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    await apiFetch("/tasks", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: id,
        title: newTask.title,
        dueDate: newTask.dueDate || null,
        estimatedHours: Number(newTask.estimatedHours || 0),
        assigneeIds: newTask.assigneeId ? [newTask.assigneeId] : [],
      }),
    });
    setNewTask({ title: "", dueDate: "", estimatedHours: "4", assigneeId: "" });
    loadAll();
  }

  async function moveTask(taskId: string, status: string) {
    setError("");
    try {
      await apiFetch(`/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ status }) });
      loadAll();
    } catch (err: any) {
      setError(err.message);
    }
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

  async function generateClientLink() {
    const res = await apiFetch<{ path: string }>(`/workspaces/${id}/client-link`, { method: "POST" });
    setShareUrl(`${window.location.origin}${res.path}`);
  }

  if (!workspace) return <div className="text-sm text-slate-500">Loading workspace...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{workspace.name}</h1>
          <p className="text-sm text-slate-500">{workspace.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {(["kanban", "list", "calendar", "wiki"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                view === v ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {v}
            </button>
          ))}
          {user?.role === "ADMIN" && (
            <button onClick={generateClientLink} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
              Client Read-Only Link
            </button>
          )}
        </div>
      </div>

      {shareUrl && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-800">
          External Client Milestone URL: <span className="font-mono font-semibold">{shareUrl}</span>
        </div>
      )}
      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <form onSubmit={createTask} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <input
          required
          placeholder="Task title..."
          value={newTask.title}
          onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          type="datetime-local"
          value={newTask.dueDate}
          onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          step="0.5"
          placeholder="Est hrs"
          value={newTask.estimatedHours}
          onChange={(e) => setNewTask({ ...newTask, estimatedHours: e.target.value })}
          className="w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <select
          value={newTask.assigneeId}
          onChange={(e) => setNewTask({ ...newTask, assigneeId: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">Unassigned</option>
          {workspace.members.map((m: any) => (
            <option key={m.user.id} value={m.user.id}>
              {m.user.fullName} {m.user.leaveRequests?.length > 0 ? "(On Leave)" : ""}
            </option>
          ))}
        </select>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add Task</button>
      </form>

      {view === "kanban" && (
        <div className="grid gap-3 md:grid-cols-5">
          {COLUMNS.map((col) => (
            <div key={col} className="rounded-xl border border-slate-200 bg-slate-100/70 p-3">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">{col.replace("_", " ")}</div>
              <div className="space-y-2.5">
                {tasks.filter((t) => t.status === col).map((t) => (
                  <div key={t.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-800">{t.title}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${t.isOverdue || t.priority === "CRITICAL" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-700"}`}>
                        {t.isOverdue ? "OVERDUE" : t.priority}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "No due date"} · {t.estimatedHours}h est
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <select
                        value={t.status}
                        onChange={(e) => moveTask(t.id, e.target.value)}
                        className="rounded border border-slate-200 px-1.5 py-1 text-[11px]"
                      >
                        {COLUMNS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => toggleTimer(t.id)}
                        className={`rounded px-2 py-1 text-[11px] font-semibold ${
                          activeTimerTask === t.id ? "bg-rose-600 text-white" : "bg-slate-900 text-white"
                        }`}
                      >
                        {activeTimerTask === t.id ? "Stop" : "Timer"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "list" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Task</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Status</th>
                <th className="p-3">Due Date</th>
                <th className="p-3">Est Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td className="p-3 font-medium">{t.title}</td>
                  <td className="p-3">{t.isOverdue ? "CRITICAL / OVERDUE" : t.priority}</td>
                  <td className="p-3">{t.status}</td>
                  <td className="p-3">{t.dueDate ? new Date(t.dueDate).toLocaleString() : "-"}</td>
                  <td className="p-3">{t.estimatedHours}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === "calendar" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-semibold">Upcoming Task Schedule</h2>
          <div className="space-y-2">
            {tasks.filter((t) => t.dueDate).map((t) => (
              <div key={t.id} className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                <span className="font-medium">{new Date(t.dueDate).toDateString()}</span>
                <span>{t.title} ({t.status})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "wiki" && (
        <div className="space-y-3">
          {workspace.notes.length === 0 && <div className="text-sm text-slate-500">No notes published to this workspace wiki yet.</div>}
          {workspace.notes.map((n: any) => (
            <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-semibold">{n.title}</h3>
              <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{n.content}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
