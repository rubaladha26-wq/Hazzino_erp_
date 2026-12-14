"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function DirectoryPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [skill, setSkill] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (skill) params.set("skill", skill);
    if (q) params.set("q", q);
    apiFetch<any[]>(`/users/directory?${params.toString()}`).then(setUsers).catch(() => {});
  }, [skill, q]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Employee Directory & Skill Matrix</h1>
        <p className="text-sm text-slate-500">Search colleagues by department, name, or technical skill</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input placeholder="Search name or department..." value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 rounded-lg border bg-white px-3 py-2 text-sm" />
        <input placeholder="Filter by skill (e.g. React, QA)..." value={skill} onChange={(e) => setSkill(e.target.value)} className="w-64 rounded-lg border bg-white px-3 py-2 text-sm" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {users.map((u) => (
          <div key={u.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="font-semibold">{u.fullName}</div>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.onLeave ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}>
                {u.onLeave ? "On Leave" : "Available"}
              </span>
            </div>
            <div className="text-xs text-slate-500">{u.employeeId} · {u.designation} · {u.department}</div>
            <div className="mt-1 text-xs text-slate-600">{u.email}</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(u.skills || []).map((s: string) => (
                <span key={s} className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">{s}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
