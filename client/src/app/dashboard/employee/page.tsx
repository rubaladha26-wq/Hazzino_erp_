"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Clock, Bell, Megaphone, CheckSquare, Play, Square, CalendarOff, Plus } from "lucide-react";
import { apiFetch, AuthUser, getStoredUser } from "@/lib/api";

const STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "REVIEW_QA", "DONE"] as const;
const PRIORITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

function getCountdownLabel(dueDate: string | null, status: string) {
  if (status === "DONE") return { text: "Completed", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" };
  if (!dueDate) return { text: "No deadline", cls: "bg-slate-100 text-slate-600 border-slate-200" };
  const diffHours = Math.round((new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60));
  if (diffHours < 0) return { text: `Overdue ${Math.abs(diffHours)}h`, cls: "bg-rose-100 text-rose-700 border-rose-200" };
  if (diffHours <= 24) return { text: `Due in ${diffHours}h`, cls: "bg-amber-100 text-amber-800 border-amber-200" };
  const days = Math.ceil(diffHours / 24);
  if (days <= 3) return { text: `Due in ${days}d`, cls: "bg-sky-100 text-sky-700 border-sky-200" };
  return { text: `Due in ${days}d`, cls: "bg-slate-100 text-slate-600 border-slate-200" };
}

function getPriorityBadge(priority: string, isOverdue: boolean) {
  if (isOverdue || priority === "CRITICAL") return "bg-rose-100 text-rose-700 border-rose-200";
  if (priority === "HIGH") return "bg-amber-100 text-amber-800 border-amber-200";
  if (priority === "MEDIUM") return "bg-sky-100 text-sky-700 border-sky-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function getStatusBadge(status: string) {
  if (status === "DONE") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (status === "REVIEW_QA") return "bg-violet-100 text-violet-700 border-violet-200";
  if (status === "IN_PROGRESS") return "bg-sky-100 text-sky-700 border-sky-200";
  if (status === "TODO") return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export default function EmployeeDashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any>({ balances: [], requests: [] });
  const [todos, setTodos] = useState<any[]>([]);
  const [todoInput, setTodoInput] = useState("");
  const [notifications, setNotifications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [dsr, setDsr] = useState({ completed: "", ongoing: "", blockers: "" });
  const [dsrSaved, setDsrSaved] = useState("");
  const [activeTimerTask, setActiveTimerTask] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("OPEN");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [taskError, setTaskError] = useState("");
  const [newTask, setNewTask] = useState({
    workspaceId: "",
    title: "",
    status: "TODO",
    priority: "AUTO",
    dueDate: "",
    estimatedHours: "2",
  });

  async function loadAll() {
    const currentUser = getStoredUser();
    setUser(currentUser);
    const [q, ws, lv, td, notif, ann, mtg, draft] = await Promise.all([
      apiFetch<any[]>("/tasks/my-queue?includeDone=true").catch(() => []),
      apiFetch<any[]>("/workspaces").catch(() => []),
      apiFetch<any>("/leaves").catch(() => ({ balances: [], requests: [] })),
      apiFetch<any[]>("/personal/todos").catch(() => []),
      apiFetch<any[]>("/users/notifications/me").catch(() => []),
      apiFetch<any>("/chat/announcements").catch(() => ({ messages: [] })),
      apiFetch<any[]>("/meetings").catch(() => []),
      apiFetch<any>("/dsr/draft").catch(() => ({})),
    ]);
    setTasks(q);
    setWorkspaces(ws);
    if (ws[0] && !newTask.workspaceId) {
      setNewTask((prev) => ({ ...prev, workspaceId: ws[0].id }));
    }
    setLeaves(lv);
    setTodos(td);
    setNotifications(notif);
    setAnnouncements(ann.messages || []);
    setMeetings(mtg.slice(0, 4));
    setDsr({
      completed: draft.completedDraft || "",
      ongoing: draft.ongoingDraft || "",
      blockers: draft.blockersDraft || "",
    });
    const running = q.find((t) => t.timeLogs?.some((l: any) => !l.endedAt));
    setActiveTimerTask(running ? running.id : null);
  }

  useEffect(() => { loadAll(); }, []);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    setTaskError("");
    if (!newTask.workspaceId) {
      setTaskError("You need to belong to a workspace before creating a task.");
      return;
    }
    try {
      await apiFetch("/tasks", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: newTask.workspaceId,
          title: newTask.title,
          status: newTask.status,
          priority: newTask.priority,
          dueDate: newTask.dueDate || null,
          estimatedHours: Number(newTask.estimatedHours || 0),
          assigneeIds: user ? [user.id] : [],
        }),
      });
      setNewTask((prev) => ({ ...prev, title: "", dueDate: "", estimatedHours: "2" }));
      loadAll();
    } catch (err: any) {
      setTaskError(err.message);
    }
  }

  async function updateTask(taskId: string, patch: { status?: string; priority?: string }) {
    setTaskError("");
    try {
      await apiFetch(`/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      loadAll();
    } catch (err: any) {
      setTaskError(err.message);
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

  async function submitDsr(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/dsr", { method: "POST", body: JSON.stringify(dsr) });
    setDsrSaved("End-of-Day DSR submitted.");
  }

  async function addQuickTodo(e: React.FormEvent) {
    e.preventDefault();
    if (!todoInput.trim()) return;
    await apiFetch("/personal/todos", { method: "POST", body: JSON.stringify({ title: todoInput }) });
    setTodoInput("");
    loadAll();
  }

  const openTasks = tasks.filter((t) => t.status !== "DONE");
  const urgentCount = openTasks.filter((t) => t.isOverdue || t.priority === "CRITICAL" || t.priority === "HIGH").length;
  const totalLoggedMins = tasks.reduce((sum, t) => sum + (t.timeLogs || []).reduce((s: number, l: any) => s + (l.durationMinutes || 0), 0), 0);
  const casualBal = leaves.balances?.find((b: any) => b.category === "CASUAL");
  const casualLeft = casualBal ? casualBal.allocated + casualBal.carriedOver - casualBal.used : 0;

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === "OPEN" && t.status === "DONE") return false;
    if (statusFilter !== "ALL" && statusFilter !== "OPEN" && t.status !== statusFilter) return false;
    if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
            <Briefcase className="h-3.5 w-3.5" /> Employee Workspace
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Welcome, {user?.fullName || "Employee"}</h1>
          <p className="text-sm text-slate-500">{user?.designation} · {user?.department}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/leaves" className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <CalendarOff className="h-3.5 w-3.5" /> Apply Leave
          </Link>
          <Link href="/dashboard/workspaces" className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500">
            Open Workspaces
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Open Assigned Tasks</div>
          <div className="mt-1 text-2xl font-bold">{openTasks.length}</div>
          <div className="text-xs text-slate-400">{tasks.filter((t) => t.status === "DONE").length} completed</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-rose-600">Urgent / Overdue</div>
          <div className="mt-1 text-2xl font-bold text-rose-700">{urgentCount}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Time Logged</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600">{Math.round((totalLoggedMins / 60) * 10) / 10}h</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Casual Leave Remaining</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{casualLeft} days</div>
        </div>
      </div>

      {/* Tasks + Status + Priorities Manager */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">My Tasks, Status & Priorities</h2>
              <p className="text-xs text-slate-500">Create tasks, update status or priority, filter views, and track time</p>
            </div>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>

          {taskError && <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{taskError}</div>}

          {/* Quick Add Task Form */}
          <form onSubmit={createTask} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-6">
            <select
              value={newTask.workspaceId}
              onChange={(e) => setNewTask({ ...newTask, workspaceId: e.target.value })}
              className="rounded-lg border bg-white px-2 py-2 text-xs md:col-span-1"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            <input
              required
              placeholder="New task title..."
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              className="rounded-lg border bg-white px-2.5 py-2 text-xs md:col-span-2"
            />
            <select
              value={newTask.status}
              onChange={(e) => setNewTask({ ...newTask, status: e.target.value })}
              className="rounded-lg border bg-white px-2 py-2 text-xs"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </select>
            <select
              value={newTask.priority}
              onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
              className="rounded-lg border bg-white px-2 py-2 text-xs"
            >
              <option value="AUTO">Priority: Auto</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <button className="inline-flex items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500">
              <Plus className="h-3.5 w-3.5" /> Add Task
            </button>
            <input
              type="datetime-local"
              value={newTask.dueDate}
              onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
              className="rounded-lg border bg-white px-2 py-1.5 text-xs md:col-span-3"
            />
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="Estimated hours"
              value={newTask.estimatedHours}
              onChange={(e) => setNewTask({ ...newTask, estimatedHours: e.target.value })}
              className="rounded-lg border bg-white px-2 py-1.5 text-xs md:col-span-3"
            />
          </form>

          {/* Status Filter Pills */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-500 mr-1">Status:</span>
              {["OPEN", "ALL", ...STATUSES].map((s) => {
                const count =
                  s === "OPEN" ? openTasks.length : s === "ALL" ? tasks.length : tasks.filter((t) => t.status === s).length;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                      statusFilter === s
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {s.replace("_", " ")} ({count})
                  </button>
                );
              })}
            </div>

            {/* Priority Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-500 mr-1">Priority:</span>
              {["ALL", ...PRIORITIES].map((p) => {
                const count = p === "ALL" ? tasks.length : tasks.filter((t) => t.priority === p).length;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                      priorityFilter === p
                        ? "border-sky-600 bg-sky-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {p} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task Rows */}
          <div className="space-y-2.5">
            {filteredTasks.length === 0 && (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-400">
                No tasks match the selected status and priority filters.
              </div>
            )}
            {filteredTasks.map((t) => {
              const countdown = getCountdownLabel(t.dueDate, t.status);
              const isRunning = activeTimerTask === t.id;
              const loggedMins = (t.timeLogs || []).reduce((s: number, l: any) => s + (l.durationMinutes || 0), 0);
              return (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-[200px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/dashboard/workspaces/${t.workspaceId}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                        {t.title}
                      </Link>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getPriorityBadge(t.priority, t.isOverdue)}`}>
                        {t.isOverdue && t.status !== "DONE" ? "OVERDUE · " : ""}{t.priority}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadge(t.status)}`}>
                        {t.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {t.workspace?.name} · {t.estimatedHours}h est · {loggedMins}m logged
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${countdown.cls}`}>
                      {countdown.text}
                    </span>
                    <select
                      aria-label="Task status"
                      value={t.status}
                      onChange={(e) => updateTask(t.id, { status: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s.replace("_", " ")}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Task priority"
                      value={t.priority}
                      onChange={(e) => updateTask(t.id, { priority: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => toggleTimer(t.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white ${
                        isRunning ? "bg-rose-600 hover:bg-rose-500" : "bg-slate-900 hover:bg-slate-800"
                      }`}
                    >
                      {isRunning ? <><Square className="h-3 w-3" /> Stop</> : <><Play className="h-3 w-3" /> Start</>}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Alerts & Announcements */}
        <div className="space-y-6">
          <div className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              <h2 className="font-semibold text-slate-900">Alerts & Mentions</h2>
            </div>
            <div className="mt-3 max-h-52 space-y-2 overflow-y-auto text-xs">
              {notifications.length === 0 && <div className="text-slate-400">No new alerts.</div>}
              {notifications.slice(0, 6).map((n) => (
                <div key={n.id} className="rounded-lg border bg-slate-50 p-2.5">
                  <div className="font-semibold text-slate-800">{n.title}</div>
                  <div className="text-slate-600">{n.body}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-sky-600" />
              <h2 className="font-semibold text-slate-900">Company Announcements</h2>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {announcements.length === 0 && <div className="text-slate-400">No announcements yet.</div>}
              {announcements.slice(0, 4).map((a) => (
                <div key={a.id} className="rounded-lg border border-sky-100 bg-sky-50/50 p-2.5">
                  <div className="font-semibold text-sky-900">{a.sender?.fullName}</div>
                  <div className="mt-0.5 text-slate-700">{a.content}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* DSR + Private Quick To-Dos + Workspaces/Meetings */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submitDsr} className="rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="font-semibold text-slate-900">End-of-Day Daily Status Report (DSR)</h2>
          <p className="text-xs text-slate-500">Auto-populated from today&apos;s completed tasks and timer logs</p>
          {dsrSaved && <div className="mt-2 rounded bg-emerald-50 p-2 text-xs text-emerald-700">{dsrSaved}</div>}
          <div className="mt-3 space-y-2.5">
            <textarea rows={2} placeholder="Completed today..." value={dsr.completed} onChange={(e) => setDsr({ ...dsr, completed: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
            <textarea rows={2} placeholder="Ongoing work..." value={dsr.ongoing} onChange={(e) => setDsr({ ...dsr, ongoing: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
            <textarea rows={2} placeholder="Blockers (if any)..." value={dsr.blockers} onChange={(e) => setDsr({ ...dsr, blockers: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
            <button className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500">Submit DSR</button>
          </div>
        </form>

        <div className="space-y-6">
          <div className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-sky-600" />
                <h2 className="font-semibold text-slate-900">Private Daily To-Do List</h2>
              </div>
              <Link href="/dashboard/personal" className="text-xs font-medium text-sky-600 hover:underline">Manage Notes & Promote</Link>
            </div>
            <form onSubmit={addQuickTodo} className="mt-3 flex gap-2">
              <input value={todoInput} onChange={(e) => setTodoInput(e.target.value)} placeholder="Add private reminder..." className="flex-1 rounded-lg border px-3 py-1.5 text-sm" />
              <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Add</button>
            </form>
            <div className="mt-3 space-y-1.5 text-sm">
              {todos.slice(0, 5).map((t) => (
                <label key={t.id} className="flex items-center gap-2 rounded border px-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={t.isDone}
                    onChange={async (e) => {
                      await apiFetch(`/personal/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ isDone: e.target.checked }) });
                      loadAll();
                    }}
                  />
                  <span className={t.isDone ? "line-through text-slate-400" : ""}>{t.title}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-xs">
            <h2 className="font-semibold text-slate-900">Assigned Workspaces & Upcoming Meetings</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {workspaces.map((w) => (
                <Link key={w.id} href={`/dashboard/workspaces/${w.id}`} className="rounded-lg border bg-slate-50 px-3 py-1.5 text-xs font-semibold hover:border-sky-400">
                  {w.name}
                </Link>
              ))}
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-slate-600">
              {meetings.length === 0 && <div className="text-slate-400">No upcoming meetings.</div>}
              {meetings.map((m) => (
                <div key={m.id} className="flex justify-between border-t pt-1.5">
                  <span className="font-medium text-slate-800">{m.title}</span>
                  <span>{new Date(m.startTime).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
