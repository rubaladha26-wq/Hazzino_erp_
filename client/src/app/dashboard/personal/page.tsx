"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function PersonalProductivityPage() {
  const [todos, setTodos] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [todoTitle, setTodoTitle] = useState("");
  const [noteForm, setNoteForm] = useState({ title: "", content: "" });
  const [targetWs, setTargetWs] = useState("");

  const load = () => {
    apiFetch<any[]>("/personal/todos").then(setTodos).catch(() => {});
    apiFetch<any[]>("/personal/notes").then(setNotes).catch(() => {});
    apiFetch<any[]>("/workspaces").then((ws) => {
      setWorkspaces(ws);
      if (ws[0] && !targetWs) setTargetWs(ws[0].id);
    }).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  async function addTodo(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/personal/todos", { method: "POST", body: JSON.stringify({ title: todoTitle }) });
    setTodoTitle("");
    load();
  }

  async function promoteTodo(id: string) {
    if (!targetWs) return alert("Select a workspace first");
    await apiFetch(`/personal/todos/${id}/promote`, { method: "POST", body: JSON.stringify({ workspaceId: targetWs }) });
    load();
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/personal/notes", { method: "POST", body: JSON.stringify(noteForm) });
    setNoteForm({ title: "", content: "" });
    load();
  }

  async function publishNote(id: string) {
    if (!targetWs) return alert("Select a workspace first");
    await apiFetch(`/personal/notes/${id}/publish`, { method: "PATCH", body: JSON.stringify({ workspaceId: targetWs }) });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Personal To-Dos & Private Notes</h1>
        <select value={targetWs} onChange={(e) => setTargetWs(e.target.value)} className="rounded-lg border bg-white px-3 py-1.5 text-sm">
          {workspaces.map((w) => <option key={w.id} value={w.id}>Target Workspace: {w.name}</option>)}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Private To-Do List</h2>
          <form onSubmit={addTodo} className="mt-3 flex gap-2">
            <input required value={todoTitle} onChange={(e) => setTodoTitle(e.target.value)} placeholder="Personal task..." className="flex-1 rounded-lg border px-3 py-2 text-sm" />
            <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add</button>
          </form>
          <div className="mt-4 space-y-2">
            {todos.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={t.isDone}
                    onChange={async (e) => {
                      await apiFetch(`/personal/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ isDone: e.target.checked }) });
                      load();
                    }}
                  />
                  <span className={t.isDone ? "line-through text-slate-400" : ""}>{t.title}</span>
                </label>
                {!t.promotedTaskId ? (
                  <button onClick={() => promoteTodo(t.id)} className="text-xs font-medium text-indigo-600 hover:underline">Promote to Task</button>
                ) : (
                  <span className="text-xs text-emerald-600">Promoted</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Notes (Private by default)</h2>
          <form onSubmit={addNote} className="mt-3 space-y-2">
            <input required value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} placeholder="Note title..." className="w-full rounded-lg border px-3 py-2 text-sm" />
            <textarea required rows={3} value={noteForm.content} onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })} placeholder="Markdown / code notes..." className="w-full rounded-lg border px-3 py-2 font-mono text-sm" />
            <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Save Private Note</button>
          </form>
          <div className="mt-4 space-y-3">
            {notes.map((n) => (
              <div key={n.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{n.title}</span>
                  {n.isPublicToWiki ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">Published to Wiki</span>
                  ) : (
                    <button onClick={() => publishNote(n.id)} className="text-xs font-medium text-indigo-600 hover:underline">Publish to Wiki</button>
                  )}
                </div>
                <pre className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{n.content}</pre>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
