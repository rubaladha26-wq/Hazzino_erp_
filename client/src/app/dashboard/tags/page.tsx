"use client";
import { useEffect, useState } from "react";
import { Tag, Star, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function TagsPage() {
  const [tags, setTags] = useState<any[]>([]);
  const [showFavouritesOnly, setShowFavouritesOnly] = useState(false);
  const [form, setForm] = useState({ name: "", color: "#10b981", isFavourite: true });

  const load = () => apiFetch<any[]>("/erp/tags").then(setTags).catch(() => {});
  useEffect(() => { load(); }, []);

  async function addTag(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/tags", { method: "POST", body: JSON.stringify(form) });
    setForm({ name: "", color: "#10b981", isFavourite: true });
    load();
  }

  async function toggleFavourite(tag: any) {
    await apiFetch(`/erp/tags/${tag.id}`, { method: "PATCH", body: JSON.stringify({ isFavourite: !tag.isFavourite }) });
    load();
  }

  async function removeTag(id: string) {
    await apiFetch(`/erp/tags/${id}`, { method: "DELETE" });
    load();
  }

  const visible = showFavouritesOnly ? tags.filter((t) => t.isFavourite) : tags;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            <Tag className="h-3.5 w-3.5" /> Labels & Bookmarks
          </span>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Tags & Favourite Tags</h1>
          <p className="text-sm text-slate-500">Organize projects, contracts, expenses, and tasks with starred favourite tags.</p>
        </div>
        <button
          onClick={() => setShowFavouritesOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
            showFavouritesOnly ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-700"
          }`}
        >
          <Star className="h-3.5 w-3.5" /> {showFavouritesOnly ? "Showing Favourite Tags" : "Show Favourite Tags Only"}
        </button>
      </div>

      <form onSubmit={addTag} className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4 shadow-xs">
        <input required placeholder="Tag name (e.g. Priority Client, Q4 Audit)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="flex-1 rounded-lg border px-3 py-2 text-sm" />
        <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 w-14 rounded border p-1" />
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={form.isFavourite} onChange={(e) => setForm({ ...form, isFavourite: e.target.checked })} />
          Favourite Tag
        </label>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create Tag</button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.length === 0 && <div className="rounded-xl border bg-white p-6 text-sm text-slate-400">No tags yet.</div>}
        {visible.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="h-4 w-4 rounded-full" style={{ backgroundColor: t.color }} />
              <span className="font-semibold text-slate-800">{t.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => toggleFavourite(t)} title="Toggle Favourite" className={t.isFavourite ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}>
                <Star className="h-4 w-4 fill-current" />
              </button>
              <button onClick={() => removeTag(t.id)} title="Delete" className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
