"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ShieldCheck, ExternalLink, Activity, Megaphone, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<{ channelId: string | null; messages: any[] }>({ channelId: null, messages: [] });

  const [announcementText, setAnnouncementText] = useState("");
  const [coordForm, setCoordForm] = useState({ workspaceId: "", userId: "", isCoordinator: true });
  const [clientLink, setClientLink] = useState("");
  const [overrideRemarks, setOverrideRemarks] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState("");

  async function loadAll() {
    const [d, logs, lv, ws, dir, notif, ann] = await Promise.all([
      apiFetch<any>("/reports/admin/dashboard").catch(() => null),
      apiFetch<any[]>("/reports/admin/audit-logs").catch(() => []),
      apiFetch<any>("/leaves?scope=all").catch(() => ({ requests: [] })),
      apiFetch<any[]>("/workspaces").catch(() => []),
      apiFetch<any[]>("/users/directory").catch(() => []),
      apiFetch<any[]>("/users/notifications/me").catch(() => []),
      apiFetch<any>("/chat/announcements").catch(() => ({ channelId: null, messages: [] })),
    ]);
    setDashboard(d);
    setAuditLogs(logs);
    setLeaves(lv.requests || []);
    setWorkspaces(ws);
    setUsers(dir);
    setNotifications(notif);
    setAnnouncements(ann);
    if (ws[0] && !coordForm.workspaceId) setCoordForm((f) => ({ ...f, workspaceId: ws[0].id }));
    if (dir[0] && !coordForm.userId) setCoordForm((f) => ({ ...f, userId: dir[0].id }));
  }

  useEffect(() => { loadAll(); }, []);

  async function generateClientLink(workspaceId: string) {
    const res = await apiFetch<{ path: string }>(`/workspaces/${workspaceId}/client-link`, { method: "POST" });
    setClientLink(`${window.location.origin}${res.path}`);
  }

  async function overrideLeave(id: string, status: "APPROVED" | "REJECTED") {
    await apiFetch(`/leaves/${id}/decision`, {
      method: "PATCH",
      body: JSON.stringify({ status, remarks: overrideRemarks[id] || "Director override" }),
    });
    setStatusMsg(`Leave updated to ${status}`);
    loadAll();
  }

  async function assignCoordinator(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch(`/workspaces/${coordForm.workspaceId}/coordinator`, {
      method: "PATCH",
      body: JSON.stringify({ userId: coordForm.userId, isCoordinator: coordForm.isCoordinator }),
    });
    setStatusMsg("Workspace Coordinator role updated.");
    loadAll();
  }

  async function postAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!announcements.channelId || !announcementText.trim()) return;
    await apiFetch(`/chat/channels/${announcements.channelId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: announcementText }),
    });
    setAnnouncementText("");
    loadAll();
  }

  const totalOverdue = dashboard?.overdueTasks?.length || 0;
  const overloadedCount = (dashboard?.bandwidthRadar || []).filter((b: any) => b.bandwidthStatus === "OVERLOADED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Admin / Director Control Center
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Executive Operations Dashboard</h1>
          <p className="text-sm text-slate-500">Company-wide project health, overdue escalations, workload radar, leave overrides, and audit logs.</p>
        </div>
        <Link href="/dashboard/workspaces" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
          Manage Workspaces
        </Link>
      </div>

      {statusMsg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{statusMsg}</div>}

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Active Workspaces</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{workspaces.length}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Active Employees</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{users.length}</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-rose-600">Escalated Overdue Tasks</div>
          <div className="mt-1 text-2xl font-bold text-rose-700">{totalOverdue}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-amber-700">Overloaded Staff</div>
          <div className="mt-1 text-2xl font-bold text-amber-800">{overloadedCount}</div>
        </div>
      </div>

      {/* Project Health + Client Read-Only Milestone Links */}
      <div className="rounded-xl border bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Company-Wide Project Health & Client Links</h2>
            <p className="text-xs text-slate-500">Estimated vs actual hours logged, completion rate, and read-only client milestone URLs</p>
          </div>
          {clientLink && (
            <a href={clientLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 font-mono text-xs text-indigo-700">
              {clientLink} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {(dashboard?.projectHealth || []).map((ws: any) => (
            <div key={ws.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <Link href={`/dashboard/workspaces/${ws.id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                  {ws.name}
                </Link>
                <span className="text-xs font-bold text-indigo-600">{ws.completionRate}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-indigo-600" style={{ width: `${ws.completionRate}%` }} />
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {ws.doneTasks}/{ws.totalTasks} done · {ws.overdueCount} overdue · {ws.actualHours}h / {ws.estimatedHours}h est
              </div>
              <button
                onClick={() => generateClientLink(ws.id)}
                className="mt-3 w-full rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Generate Client Read-Only Link
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Overdue Alerts & Bandwidth Radar */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <h2 className="font-semibold text-slate-900">Escalated Overdue Task Alerts</h2>
          </div>
          <div className="mt-3 space-y-2.5">
            {totalOverdue === 0 && <div className="text-sm text-slate-400">No overdue tasks across workspaces.</div>}
            {(dashboard?.overdueTasks || []).map((t: any) => (
              <div key={t.id} className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 text-sm">
                <div className="flex items-center justify-between font-semibold text-rose-900">
                  <span>{t.title}</span>
                  <span className="text-xs">CRITICAL / OVERDUE</span>
                </div>
                <div className="mt-1 text-xs text-rose-700">
                  Workspace: {t.workspace?.name} · Assignees: {t.assignees?.map((a: any) => a.user.fullName).join(", ") || "Unassigned"}
                </div>
              </div>
            ))}
          </div>

          {notifications.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <h3 className="text-xs font-bold uppercase text-slate-500">Collision & System Alerts</h3>
              <div className="mt-2 space-y-1.5">
                {notifications.slice(0, 5).map((n) => (
                  <div key={n.id} className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-semibold">{n.title}:</span> {n.body}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Employee Workload & Bandwidth Radar</h2>
          </div>
          <div className="mt-3 space-y-2">
            {(dashboard?.bandwidthRadar || []).map((b: any) => (
              <div key={b.userId} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{b.fullName}</div>
                  <div className="text-xs text-slate-500">{b.department} · {b.activeTaskCount} active tasks · {b.activeEstimatedHours}h est</div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  b.bandwidthStatus === "OVERLOADED"
                    ? "bg-rose-100 text-rose-700"
                    : b.bandwidthStatus === "AVAILABLE"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-100 text-slate-700"
                }`}>
                  {b.bandwidthStatus} ({b.utilizationPct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Leave Decision Override + Coordinator Designation + Broadcast */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="font-semibold text-slate-900">Leave Override Controls</h2>
          <p className="text-xs text-slate-500">Admin authority to approve, reject, or override any leave decision</p>
          <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto">
            {leaves.length === 0 && <div className="text-sm text-slate-400">No leave requests found.</div>}
            {leaves.map((l) => (
              <div key={l.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{l.user?.fullName} · {l.category}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold">{l.status}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {new Date(l.startDate).toLocaleDateString()} - {new Date(l.endDate).toLocaleDateString()} · {l.reason}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    placeholder="Override remark..."
                    value={overrideRemarks[l.id] || ""}
                    onChange={(e) => setOverrideRemarks({ ...overrideRemarks, [l.id]: e.target.value })}
                    className="flex-1 rounded border px-2 py-1 text-xs"
                  />
                  <button onClick={() => overrideLeave(l.id, "APPROVED")} className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">
                    Approve
                  </button>
                  <button onClick={() => overrideLeave(l.id, "REJECTED")} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <form onSubmit={assignCoordinator} className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-indigo-600" />
              <h2 className="font-semibold text-slate-900">Designate Workspace Coordinator</h2>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <select value={coordForm.workspaceId} onChange={(e) => setCoordForm({ ...coordForm, workspaceId: e.target.value })} className="rounded border p-2 text-xs">
                {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <select value={coordForm.userId} onChange={(e) => setCoordForm({ ...coordForm, userId: e.target.value })} className="rounded border p-2 text-xs">
                {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
              <select value={String(coordForm.isCoordinator)} onChange={(e) => setCoordForm({ ...coordForm, isCoordinator: e.target.value === "true" })} className="rounded border p-2 text-xs">
                <option value="true">Grant Coordinator</option>
                <option value="false">Revoke Coordinator</option>
              </select>
            </div>
            <button className="mt-3 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white">Update Coordinator</button>
          </form>

          <form onSubmit={postAnnouncement} className="rounded-xl border bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-indigo-600" />
              <h2 className="font-semibold text-slate-900">Company Announcements Broadcast</h2>
            </div>
            <div className="mt-3 flex gap-2">
              <input
                required
                placeholder="Broadcast announcement to all employees..."
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="flex-1 rounded-lg border px-3 py-2 text-sm"
              />
              <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Post</button>
            </div>
          </form>
        </div>
      </div>

      {/* System Audit Logs */}
      <div className="rounded-xl border bg-white p-5 shadow-xs">
        <h2 className="font-semibold text-slate-900">System Audit Logs</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="p-2.5">Timestamp</th>
                <th className="p-2.5">Action</th>
                <th className="p-2.5">Entity</th>
                <th className="p-2.5">Actor ID</th>
                <th className="p-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {auditLogs.length === 0 && (
                <tr><td colSpan={5} className="p-3 text-center text-slate-400">No audit events logged yet.</td></tr>
              )}
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-2.5 text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="p-2.5 font-semibold text-slate-800">{log.action}</td>
                  <td className="p-2.5">{log.entity}</td>
                  <td className="p-2.5 font-mono text-slate-500">{log.actorId.slice(0, 8)}...</td>
                  <td className="p-2.5 font-mono text-slate-500">{log.metaJson || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
