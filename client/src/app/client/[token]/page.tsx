"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_URL } from "@/lib/api";

export default function PublicClientMilestonePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/public/client/${token}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Invalid or expired link");
        return res.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [token]);

  if (error) return <div className="p-10 text-center text-rose-600">{error}</div>;
  if (!data) return <div className="p-10 text-center text-slate-500">Loading milestone status...</div>;

  const doneCount = data.tasks.filter((t: any) => t.status === "DONE").length;
  const pct = data.tasks.length ? Math.round((doneCount / data.tasks.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-8">
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Read-Only Client Milestone Tracker</div>
        <h1 className="mt-1 text-2xl font-bold">{data.name}</h1>
        <p className="text-sm text-slate-500">{data.description}</p>
        <div className="mt-4 text-sm font-semibold">{pct}% Complete ({doneCount}/{data.tasks.length} milestones)</div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Milestone</th>
              <th className="p-3">Status</th>
              <th className="p-3">Target Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.tasks.map((t: any) => (
              <tr key={t.id}>
                <td className="p-3 font-medium">{t.title}</td>
                <td className="p-3">{t.status}</td>
                <td className="p-3">{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "TBD"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
