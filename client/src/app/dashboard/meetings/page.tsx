"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any[]>([]);
  const [form, setForm] = useState({ title: "", agenda: "", startTime: "", endTime: "", meetingLink: "", participantIds: [] as string[] });
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [momDraft, setMomDraft] = useState<Record<string, string>>({});

  const load = () => {
    apiFetch<any[]>("/meetings").then(setMeetings).catch(() => {});
    apiFetch<any[]>("/users/directory").then(setDirectory).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function scheduleMeeting(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ meeting: any; leaveConflicts: any[] }>("/meetings", {
      method: "POST",
      body: JSON.stringify(form),
    });
    setConflicts(res.leaveConflicts || []);
    setForm({ title: "", agenda: "", startTime: "", endTime: "", meetingLink: "", participantIds: [] });
    load();
  }

  async function saveMom(id: string) {
    await apiFetch(`/meetings/${id}/mom`, {
      method: "PATCH",
      body: JSON.stringify({ momContent: momDraft[id] || "" }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Meetings & Minutes (MoM)</h1>

      {conflicts.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Warning: Invited participant(s) on approved leave: {conflicts.map((c) => c.fullName).join(", ")}
        </div>
      )}

      <form onSubmit={scheduleMeeting} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Schedule Meeting</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input required placeholder="Meeting Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input placeholder="Video/Audio Meeting URL" value={form.meetingLink} onChange={(e) => setForm({ ...form, meetingLink: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="datetime-local" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="rounded-lg border p-2 text-sm" />
          <input type="datetime-local" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="rounded-lg border p-2 text-sm" />
        </div>
        <textarea placeholder="Agenda..." value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
        <div className="flex flex-wrap gap-2 text-xs">
          {directory.map((u) => (
            <label key={u.id} className="flex items-center gap-1 rounded border px-2 py-1">
              <input
                type="checkbox"
                checked={form.participantIds.includes(u.id)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...form.participantIds, u.id]
                    : form.participantIds.filter((id) => id !== u.id);
                  setForm({ ...form, participantIds: next });
                }}
              />
              {u.fullName} {u.onLeave ? "(On Leave)" : ""}
            </label>
          ))}
        </div>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Schedule Meeting</button>
      </form>

      <div className="space-y-4">
        {meetings.map((m) => (
          <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{m.title}</h3>
                <div className="text-xs text-slate-500">
                  {new Date(m.startTime).toLocaleString()} - {new Date(m.endTime).toLocaleTimeString()}
                </div>
              </div>
              {m.meetingLink && (
                <a href={m.meetingLink} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                  Join Room
                </a>
              )}
            </div>
            {m.agenda && <p className="mt-2 text-sm text-slate-600">{m.agenda}</p>}
            <div className="mt-3">
              <textarea
                rows={2}
                placeholder="Minutes of Meeting (MoM) & action items..."
                value={momDraft[m.id] ?? m.momContent ?? ""}
                onChange={(e) => setMomDraft({ ...momDraft, [m.id]: e.target.value })}
                className="w-full rounded-lg border border-slate-200 p-2 text-sm"
              />
              <button onClick={() => saveMom(m.id)} className="mt-2 rounded bg-slate-800 px-3 py-1 text-xs font-semibold text-white">
                Save MoM
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
