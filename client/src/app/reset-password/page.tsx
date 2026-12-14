"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getStoredUser, saveAuth, getToken } from "@/lib/api";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ newPassword }),
      });
      const user = getStoredUser();
      const token = getToken();
      if (user && token) saveAuth(token, { ...user, mustResetPassword: false });
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-slate-100">
        <h1 className="text-xl font-bold">Password Reset Required</h1>
        <p className="mt-1 text-sm text-slate-400">Set a new password (min 8 characters) before accessing your workspace.</p>
        {error && <div className="mt-4 rounded-lg bg-rose-500/15 p-3 text-sm text-rose-300">{error}</div>}
        <input
          type="password"
          minLength={8}
          required
          placeholder="New password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="mt-5 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
        />
        <button className="mt-4 w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold hover:bg-indigo-500">
          Update Password
        </button>
      </form>
    </div>
  );
}
