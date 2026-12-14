"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, getStoredUser } from "@/lib/api";

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const user = getStoredUser();

  const load = () => apiFetch<any[]>("/workspaces").then(setWorkspaces).catch(() => {});
  useEffect(() => { load(); }, []);

  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/workspaces", { method: "POST", body: JSON.stringify({ name, description }) });
    setName("");
    setDescription("");
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Project Workspaces</h1>
          <p className="text-sm text-slate-500">Isolated boards, wikis, and linked team chat channels</p>
        </div>
      </div>

      {user?.role === "ADMIN" && (
        <form onSubmit={createWorkspace} className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input
            required
            placeholder="New workspace name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
            Create Workspace
          </button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {workspaces.map((ws) => (
          <Link
            key={ws.id}
            href={`/dashboard/workspaces/${ws.id}`}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400"
          >
            <div className="text-lg font-semibold text-slate-900">{ws.name}</div>
            <p className="mt-1 text-sm text-slate-500">{ws.description || "Project workspace"}</p>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>{ws.members?.length || 0} members</span>
              <span>{ws._count?.tasks || 0} tasks</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
