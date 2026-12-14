"use client";
import { useEffect, useState } from "react";
import { Clock, Play, Square } from "lucide-react";
import { apiFetch } from "@/lib/api";

function formatElapsed(seconds: number) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export default function TimeTrackerBar() {
  const [activeLog, setActiveLog] = useState<any>(null);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [busy, setBusy] = useState(false);

  async function syncTimer() {
    try {
      const res = await apiFetch<{ active: any; todayMinutes: number; availableTasks: any[] }>("/tasks/timer/active");
      setActiveLog(res.active);
      setTodayMinutes(res.todayMinutes || 0);
      setTasks(res.availableTasks || []);
      if (res.availableTasks?.[0] && !selectedTaskId) {
        setSelectedTaskId(res.availableTasks[0].id);
      }
      if (res.active?.startedAt) {
        setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(res.active.startedAt).getTime()) / 1000)));
      } else {
        setElapsedSec(0);
      }
    } catch {
      // ignore if unauthenticated
    }
  }

  useEffect(() => {
    syncTimer();
    const poll = setInterval(syncTimer, 15000);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    if (!activeLog?.startedAt) return;
    const tick = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(activeLog.startedAt).getTime()) / 1000)));
    }, 1000);
    return () => clearInterval(tick);
  }, [activeLog]);

  async function handleStart() {
    if (!selectedTaskId || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/tasks/${selectedTaskId}/timer/start`, { method: "POST" });
      await syncTimer();
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!activeLog?.taskId || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/tasks/${activeLog.taskId}/timer/stop`, { method: "POST" });
      await syncTimer();
    } finally {
      setBusy(false);
    }
  }

  const totalTodayMins = todayMinutes + Math.floor(elapsedSec / 60);
  const todayHrs = Math.floor(totalTodayMins / 60);
  const todayRemMins = totalTodayMins % 60;

  return (
    <div className="sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-6 py-3 shadow-lg backdrop-blur">
      <div className="flex items-center gap-3">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${activeLog ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
          <Clock className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Time Tracker</span>
            {activeLog && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                RUNNING
              </span>
            )}
          </div>
          <div className="text-sm font-medium text-slate-800">
            {activeLog
              ? `${activeLog.task?.title} (${activeLog.task?.workspace?.name || "Workspace"})`
              : "Select a task to start tracking work hours"}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {!activeLog && (
          <select
            aria-label="Select task to track"
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="max-w-[260px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            {tasks.length === 0 && <option value="">No open tasks</option>}
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.workspace?.name})
              </option>
            ))}
          </select>
        )}

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm font-bold text-slate-900">
          {formatElapsed(elapsedSec)}
        </div>

        <div className="hidden text-xs text-slate-500 sm:block">
          Today: <strong className="text-slate-800">{todayHrs}h {todayRemMins}m</strong>
        </div>

        {activeLog ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleStop}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
          >
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || !selectedTaskId}
            onClick={handleStart}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" /> Start
          </button>
        )}
      </div>
    </div>
  );
}
