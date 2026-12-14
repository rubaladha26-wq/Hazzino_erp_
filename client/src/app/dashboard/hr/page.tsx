"use client";
import { useEffect, useState } from "react";
import { UserCog, Megaphone, FileText, Laptop, CalendarDays } from "lucide-react";
import { API_URL, apiFetch, getToken } from "@/lib/api";

export default function HrOperationsPage() {
  const [directory, setDirectory] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [dsrCompliance, setDsrCompliance] = useState<any[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<any[]>([]);
  const [bandwidth, setBandwidth] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [annChannelId, setAnnChannelId] = useState<string | null>(null);

  const [newEmp, setNewEmp] = useState({
    employeeId: "",
    fullName: "",
    email: "",
    department: "Engineering",
    designation: "Developer",
    joinDate: "",
    role: "EMPLOYEE",
    skills: "",
  });
  const [createdInfo, setCreatedInfo] = useState("");
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [policyForm, setPolicyForm] = useState({ category: "CASUAL", annualQuota: "12", carryForwardLimit: "0" });
  const [holidayForm, setHolidayForm] = useState({ name: "", date: "" });
  const [assetForm, setAssetForm] = useState({ userId: "", assetType: "Laptop", name: "", serialNumber: "" });
  const [docForm, setDocForm] = useState({ userId: "", docType: "OFFER_LETTER", title: "", fileUrl: "" });
  const [annText, setAnnText] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  async function load() {
    const [dir, lv, dsr, att, dash, ast, docs, ann] = await Promise.all([
      apiFetch<any[]>("/users/directory?includeInactive=true").catch(() => []),
      apiFetch<any>("/leaves?scope=all").catch(() => ({ requests: [], policies: [], holidays: [] })),
      apiFetch<any[]>("/dsr/compliance").catch(() => []),
      apiFetch<any[]>("/reports/hr/attendance").catch(() => []),
      apiFetch<any>("/reports/admin/dashboard").catch(() => ({ bandwidthRadar: [] })),
      apiFetch<any[]>("/hr-vault/assets").catch(() => []),
      apiFetch<any[]>("/hr-vault/documents").catch(() => []),
      apiFetch<any>("/chat/announcements").catch(() => ({ channelId: null })),
    ]);

    setDirectory(dir);
    setLeaves(lv.requests || []);
    setPolicies(lv.policies || []);
    setHolidays(lv.holidays || []);
    setDsrCompliance(dsr);
    setAttendanceLogs(att);
    setBandwidth(dash?.bandwidthRadar || []);
    setAssets(ast);
    setDocuments(docs);
    setAnnChannelId(ann.channelId);

    const activeFirst = dir.find((u) => u.isActive);
    if (activeFirst) {
      if (!assetForm.userId) setAssetForm((f) => ({ ...f, userId: activeFirst.id }));
      if (!docForm.userId) setDocForm((f) => ({ ...f, userId: activeFirst.id }));
    }
  }

  useEffect(() => { load(); }, []);

  async function onboardEmployee(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<any>("/users", {
      method: "POST",
      body: JSON.stringify({ ...newEmp, skills: newEmp.skills.split(",").map((s) => s.trim()).filter(Boolean) }),
    });
    setCreatedInfo(`Created ${res.email} | Temporary Password: ${res.tempPassword}`);
    setNewEmp({ employeeId: "", fullName: "", email: "", department: "Engineering", designation: "Developer", joinDate: "", role: "EMPLOYEE", skills: "" });
    load();
  }

  async function updateRole(userId: string, role: string) {
    await apiFetch(`/users/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) });
    setStatusMsg("User role updated.");
    load();
  }

  async function deactivateEmployee(userId: string) {
    await apiFetch(`/users/${userId}/deactivate`, { method: "PATCH" });
    setStatusMsg("Employee deactivated and active sessions revoked.");
    load();
  }

  async function decideLeave(id: string, status: "APPROVED" | "REJECTED") {
    await apiFetch(`/leaves/${id}/decision`, {
      method: "PATCH",
      body: JSON.stringify({ status, remarks: remarksMap[id] || "" }),
    });
    setStatusMsg(`Leave request ${status.toLowerCase()}.`);
    load();
  }

  async function savePolicy(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/leaves/policies", { method: "PUT", body: JSON.stringify(policyForm) });
    setStatusMsg(`Updated ${policyForm.category} policy.`);
    load();
  }

  async function addHoliday(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/leaves/holidays", { method: "POST", body: JSON.stringify(holidayForm) });
    setHolidayForm({ name: "", date: "" });
    load();
  }

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/hr-vault/assets", { method: "POST", body: JSON.stringify(assetForm) });
    setAssetForm({ ...assetForm, name: "", serialNumber: "" });
    load();
  }

  async function addDocument(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/hr-vault/documents", { method: "POST", body: JSON.stringify(docForm) });
    setDocForm({ ...docForm, title: "", fileUrl: "" });
    load();
  }

  async function broadcastAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annChannelId || !annText.trim()) return;
    await apiFetch(`/chat/channels/${annChannelId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: annText }),
    });
    setAnnText("");
    setStatusMsg("Announcement posted to company channel.");
  }

  async function downloadExport(format: "csv" | "xlsx" | "pdf") {
    const res = await fetch(`${API_URL}/reports/hr/export?format=${format}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hr-report.${format}`;
    a.click();
  }

  const activeCount = directory.filter((u) => u.isActive).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === "PENDING").length;
  const dsrDoneCount = dsrCompliance.filter((d) => d.submittedToday).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            <UserCog className="h-3.5 w-3.5" /> HR Manager Console
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">HR, Attendance & Lifecycle Dashboard</h1>
          <p className="text-sm text-slate-500">Account onboarding/offboarding, leave policies, approvals, DSR compliance, and IT asset vault.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => downloadExport("csv")} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold">Export CSV</button>
          <button onClick={() => downloadExport("xlsx")} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold">Export Excel</button>
          <button onClick={() => downloadExport("pdf")} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Export PDF</button>
        </div>
      </div>

      {statusMsg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{statusMsg}</div>}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Active Employees</div>
          <div className="mt-1 text-2xl font-bold">{activeCount}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Pending Leave Requests</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{pendingLeavesCount}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">DSR Submitted Today</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{dsrDoneCount} / {dsrCompliance.length}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold uppercase text-slate-500">Tracked IT Assets</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600">{assets.length}</div>
        </div>
      </div>

      {/* Onboarding + Announcements */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={onboardEmployee} className="space-y-3 rounded-xl border bg-white p-5 lg:col-span-2">
          <h2 className="font-semibold">Onboard New Employee (Forced Reset on First Login)</h2>
          {createdInfo && <div className="rounded-lg bg-emerald-50 p-3 font-mono text-xs text-emerald-800">{createdInfo}</div>}
          <div className="grid gap-3 md:grid-cols-3">
            <input required placeholder="Employee ID (EMP-005)" value={newEmp.employeeId} onChange={(e) => setNewEmp({ ...newEmp, employeeId: e.target.value })} className="rounded-lg border p-2 text-sm" />
            <input required placeholder="Full Name" value={newEmp.fullName} onChange={(e) => setNewEmp({ ...newEmp, fullName: e.target.value })} className="rounded-lg border p-2 text-sm" />
            <input required type="email" placeholder="Official Email" value={newEmp.email} onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })} className="rounded-lg border p-2 text-sm" />
            <input required placeholder="Department" value={newEmp.department} onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })} className="rounded-lg border p-2 text-sm" />
            <input required placeholder="Designation" value={newEmp.designation} onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })} className="rounded-lg border p-2 text-sm" />
            <input required type="date" value={newEmp.joinDate} onChange={(e) => setNewEmp({ ...newEmp, joinDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <select value={newEmp.role} onChange={(e) => setNewEmp({ ...newEmp, role: e.target.value })} className="rounded-lg border p-2 text-sm">
              <option value="EMPLOYEE">Role: Employee</option>
              <option value="HR_MANAGER">Role: HR Manager</option>
              <option value="ADMIN">Role: Admin / Director</option>
            </select>
            <input placeholder="Skills comma-separated (React, Node.js)" value={newEmp.skills} onChange={(e) => setNewEmp({ ...newEmp, skills: e.target.value })} className="rounded-lg border p-2 text-sm md:col-span-2" />
          </div>
          <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create Employee Account</button>
        </form>

        <form onSubmit={broadcastAnnouncement} className="flex flex-col justify-between rounded-xl border bg-white p-5">
          <div>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-600" />
              <h2 className="font-semibold">HR Announcement Broadcast</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">Post company-wide updates to the Announcements channel.</p>
            <textarea
              required
              rows={4}
              placeholder="Holiday notice, policy update, townhall reminder..."
              value={annText}
              onChange={(e) => setAnnText(e.target.value)}
              className="mt-3 w-full rounded-lg border p-2.5 text-sm"
            />
          </div>
          <button className="mt-3 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white">Send Announcement</button>
        </form>
      </div>

      {/* Employee Accounts: Role Update & Instant Offboarding */}
      <div className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-semibold">Employee Lifecycle (Role Assignment & Instant Offboarding)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-2.5">ID</th>
                <th className="p-2.5">Name</th>
                <th className="p-2.5">Department</th>
                <th className="p-2.5">System Role</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {directory.map((u) => (
                <tr key={u.id}>
                  <td className="p-2.5 font-mono text-xs">{u.employeeId}</td>
                  <td className="p-2.5 font-medium">{u.fullName}</td>
                  <td className="p-2.5 text-slate-500">{u.department} · {u.designation}</td>
                  <td className="p-2.5">
                    <select
                      disabled={!u.isActive}
                      value={u.role}
                      onChange={(e) => updateRole(u.id, e.target.value)}
                      className="rounded border px-2 py-1 text-xs"
                    >
                      <option value="EMPLOYEE">EMPLOYEE</option>
                      <option value="HR_MANAGER">HR_MANAGER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="p-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                      {u.isActive ? "Active" : "Offboarded"}
                    </span>
                  </td>
                  <td className="p-2.5">
                    {u.isActive && (
                      <button onClick={() => deactivateEmployee(u.id)} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500">
                        Deactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Leave Approvals + Leave Policy & Holidays */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 font-semibold">Leave Requests & Task Handovers</h2>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {leaves.map((l) => (
              <div key={l.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{l.user?.fullName} · {l.category} ({l.durationType})</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold">{l.status}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {new Date(l.startDate).toLocaleDateString()} - {new Date(l.endDate).toLocaleDateString()} · {l.reason}
                </div>
                {l.handovers?.length > 0 && (
                  <div className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-900">
                    Handovers: {l.handovers.map((h: any) => `${h.task?.title} -> ${h.backupUser?.fullName}`).join("; ")}
                  </div>
                )}
                {l.status === "PENDING" && (
                  <div className="mt-2 flex gap-2">
                    <input
                      placeholder="Approval/rejection remarks..."
                      value={remarksMap[l.id] || ""}
                      onChange={(e) => setRemarksMap({ ...remarksMap, [l.id]: e.target.value })}
                      className="flex-1 rounded border px-2 py-1 text-xs"
                    />
                    <button onClick={() => decideLeave(l.id, "APPROVED")} className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">Approve</button>
                    <button onClick={() => decideLeave(l.id, "REJECTED")} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <form onSubmit={savePolicy} className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold">Configure Leave Policies</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <select value={policyForm.category} onChange={(e) => setPolicyForm({ ...policyForm, category: e.target.value })} className="rounded border p-2 text-xs">
                <option value="CASUAL">CASUAL</option>
                <option value="SICK">SICK</option>
                <option value="EARNED">EARNED</option>
                <option value="COMP_OFF">COMP_OFF</option>
                <option value="UNPAID">UNPAID</option>
              </select>
              <input type="number" required placeholder="Annual Quota" value={policyForm.annualQuota} onChange={(e) => setPolicyForm({ ...policyForm, annualQuota: e.target.value })} className="rounded border p-2 text-xs" />
              <input type="number" required placeholder="Carry Forward" value={policyForm.carryForwardLimit} onChange={(e) => setPolicyForm({ ...policyForm, carryForwardLimit: e.target.value })} className="rounded border p-2 text-xs" />
            </div>
            <button className="mt-3 rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Save Policy</button>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
              {policies.map((p) => (
                <span key={p.id} className="rounded bg-slate-100 px-2 py-1">{p.category}: {p.annualQuota}d (CF {p.carryForwardLimit}d)</span>
              ))}
            </div>
          </form>

          <form onSubmit={addHoliday} className="rounded-xl border bg-white p-5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-indigo-600" />
              <h2 className="font-semibold">Company Holiday Calendar</h2>
            </div>
            <div className="mt-3 flex gap-2">
              <input required placeholder="Holiday name" value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} className="flex-1 rounded border px-2 py-1.5 text-xs" />
              <input type="date" required value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} className="rounded border px-2 py-1.5 text-xs" />
              <button className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Add</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {holidays.map((h) => (
                <span key={h.id} className="rounded bg-indigo-50 px-2 py-1 text-indigo-700">{h.name} ({new Date(h.date).toLocaleDateString()})</span>
              ))}
            </div>
          </form>
        </div>
      </div>

      {/* DSR Compliance, Attendance Logs & Bandwidth */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 font-semibold">Today&apos;s DSR Compliance</h2>
          <div className="space-y-2">
            {dsrCompliance.map((d) => (
              <div key={d.userId} className="flex items-center justify-between border-b pb-2 text-sm">
                <span>{d.fullName}</span>
                <span className={d.submittedToday ? "font-semibold text-emerald-600" : "font-semibold text-rose-600"}>
                  {d.submittedToday ? "Submitted" : "Pending"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 font-semibold">Recent Attendance Logs</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
            {attendanceLogs.length === 0 && <div className="text-slate-400">No check-in logs yet.</div>}
            {attendanceLogs.map((a) => (
              <div key={a.id} className="flex items-center justify-between border-b pb-1.5">
                <span className="font-medium">{a.user?.fullName}</span>
                <span className="text-slate-500">{new Date(a.checkIn).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 font-semibold">Bandwidth & Staffing Radar</h2>
          <div className="space-y-2">
            {bandwidth.map((b) => (
              <div key={b.userId} className="flex items-center justify-between rounded border p-2 text-xs">
                <span>{b.fullName} ({b.activeEstimatedHours}h)</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${
                  b.bandwidthStatus === "OVERLOADED" ? "bg-rose-100 text-rose-700" : b.bandwidthStatus === "AVAILABLE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"
                }`}>
                  {b.bandwidthStatus}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* IT Asset & Document Vault */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Laptop className="h-4 w-4 text-indigo-600" />
            <h2 className="font-semibold">IT Asset Vault (Hardware & Licenses)</h2>
          </div>
          <form onSubmit={addAsset} className="mb-3 grid gap-2 sm:grid-cols-4">
            <select value={assetForm.userId} onChange={(e) => setAssetForm({ ...assetForm, userId: e.target.value })} className="rounded border px-2 py-1.5 text-xs">
              <option value="">Unassigned</option>
              {directory.filter((u) => u.isActive).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </select>
            <select value={assetForm.assetType} onChange={(e) => setAssetForm({ ...assetForm, assetType: e.target.value })} className="rounded border px-2 py-1.5 text-xs">
              <option value="Laptop">Laptop</option>
              <option value="Monitor">Monitor</option>
              <option value="Software License">Software License</option>
            </select>
            <input required placeholder="Model / License" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} className="rounded border px-2 py-1.5 text-xs" />
            <div className="flex gap-1">
              <input required placeholder="Serial #" value={assetForm.serialNumber} onChange={(e) => setAssetForm({ ...assetForm, serialNumber: e.target.value })} className="w-full rounded border px-2 py-1.5 text-xs" />
              <button className="rounded bg-indigo-600 px-3 text-xs font-semibold text-white">Add</button>
            </div>
          </form>
          <div className="space-y-1.5 text-xs">
            {assets.map((a) => (
              <div key={a.id} className="flex justify-between border-b pb-1.5">
                <span>{a.assetType}: <strong>{a.name}</strong> ({a.user?.fullName || "Inventory"})</span>
                <span className="font-mono text-slate-500">{a.serialNumber}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-emerald-600" />
            <h2 className="font-semibold">Employee Document Vault (Offer Letters & NDAs)</h2>
          </div>
          <form onSubmit={addDocument} className="mb-3 grid gap-2 sm:grid-cols-4">
            <select value={docForm.userId} onChange={(e) => setDocForm({ ...docForm, userId: e.target.value })} className="rounded border px-2 py-1.5 text-xs">
              {directory.filter((u) => u.isActive).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </select>
            <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className="rounded border px-2 py-1.5 text-xs">
              <option value="OFFER_LETTER">Offer Letter</option>
              <option value="NDA">NDA</option>
            </select>
            <input required placeholder="Document title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="rounded border px-2 py-1.5 text-xs" />
            <div className="flex gap-1">
              <input required placeholder="File URL" value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} className="w-full rounded border px-2 py-1.5 text-xs" />
              <button className="rounded bg-emerald-600 px-3 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
          <div className="space-y-1.5 text-xs">
            {documents.map((d) => (
              <div key={d.id} className="flex justify-between border-b pb-1.5">
                <span>[{d.docType}] {d.title} — {d.user?.fullName}</span>
                <a href={d.fileUrl} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">Open</a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
