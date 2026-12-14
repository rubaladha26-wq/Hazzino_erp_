"use client";
import { useEffect, useState } from "react";
import { Users, UserPlus } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function UsersManagementPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [createdInfo, setCreatedInfo] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    employeeId: "",
    fullName: "",
    email: "",
    department: "Engineering",
    designation: "Developer",
    joinDate: "",
    role: "EMPLOYEE",
    skills: "",
  });

  const load = () =>
    apiFetch<any[]>("/users/directory?includeInactive=true").then(setUsers).catch(() => {});

  useEffect(() => { load(); }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<any>("/users", {
      method: "POST",
      body: JSON.stringify({ ...form, skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean) }),
    });
    setCreatedInfo(`Created ${res.email} | Temp Password: ${res.tempPassword}`);
    setForm({ employeeId: "", fullName: "", email: "", department: "Engineering", designation: "Developer", joinDate: "", role: "EMPLOYEE", skills: "" });
    load();
  }

  async function changeRole(id: string, role: string) {
    await apiFetch(`/users/${id}/role`, { method: "PATCH", body: JSON.stringify({ role }) });
    setMsg("User role updated.");
    load();
  }

  async function deactivate(id: string) {
    await apiFetch(`/users/${id}/deactivate`, { method: "PATCH" });
    setMsg("User deactivated and active sessions revoked.");
    load();
  }

  const filtered = users.filter((u) =>
    `${u.employeeId} ${u.fullName} ${u.email} ${u.department}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Users className="h-3.5 w-3.5" /> User Management
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-sm text-slate-500">Create employee accounts, assign roles, and offboard departing staff.</p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users..."
          className="rounded-lg border bg-white px-3 py-2 text-sm"
        />
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {createdInfo && <div className="rounded-lg bg-emerald-50 p-3 font-mono text-xs text-emerald-800">{createdInfo}</div>}

      <form onSubmit={createUser} className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <UserPlus className="h-4 w-4 text-indigo-600" /> Add New User
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <input required placeholder="Employee ID (EMP-006)" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required type="email" placeholder="Official Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input required type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} className="rounded-lg border p-2 text-sm" />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="rounded-lg border p-2 text-sm">
            <option value="EMPLOYEE">EMPLOYEE</option>
            <option value="HR_MANAGER">HR_MANAGER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <input placeholder="Skills comma-separated (React, QA)" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} className="rounded-lg border p-2 text-sm md:col-span-2" />
        </div>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create User</button>
      </form>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Employee ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-mono text-xs">{u.employeeId}</td>
                <td className="p-3 font-medium">{u.fullName}</td>
                <td className="p-3 text-slate-500">{u.email}</td>
                <td className="p-3">
                  <select disabled={!u.isActive} value={u.role} onChange={(e) => changeRole(u.id, e.target.value)} className="rounded border px-2 py-1 text-xs">
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="HR_MANAGER">HR_MANAGER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                    {u.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="p-3">
                  {u.isActive && (
                    <button onClick={() => deactivate(u.id)} className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white">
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
  );
}
