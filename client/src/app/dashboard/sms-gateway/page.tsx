"use client";
import { useEffect, useState } from "react";
import { MessageCircleCode } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function SmsGatewayPage() {
  const [cfg, setCfg] = useState({ provider: "TWILIO", senderId: "HAZZINO", apiKey: "", enabled: true });
  const [testSms, setTestSms] = useState({ phone: "", message: "Test alert from Hazzino ERP" });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiFetch<Record<string, any>>("/erp/settings?category=SMS").then((s) => {
      if (s.sms_gateway) setCfg(s.sms_gateway);
    }).catch(() => {});
  }, []);

  async function saveGateway(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/erp/settings", { method: "PUT", body: JSON.stringify({ key: "sms_gateway", category: "SMS", value: cfg }) });
    setMsg("SMS Gateway configuration saved.");
  }

  async function sendTest(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<any>("/erp/sms/test", { method: "POST", body: JSON.stringify(testSms) });
    setMsg(`${res.status} to ${res.phone}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          <MessageCircleCode className="h-3.5 w-3.5" /> Messaging Integration
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">SMS Gateway</h1>
        <p className="text-sm text-slate-500">Configure OTP, leave alert, and critical escalation SMS providers.</p>
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveGateway} className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="font-semibold">Gateway Credentials</h2>
          <select value={cfg.provider} onChange={(e) => setCfg({ ...cfg, provider: e.target.value })} className="w-full rounded-lg border p-2 text-sm">
            <option value="TWILIO">Twilio</option>
            <option value="MSG91">MSG91</option>
            <option value="CUSTOM_HTTP">Custom HTTP Gateway</option>
          </select>
          <input placeholder="Sender ID" value={cfg.senderId} onChange={(e) => setCfg({ ...cfg, senderId: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
          <input type="password" placeholder="API Key / Auth Token" value={cfg.apiKey} onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />
            Enable SMS notifications
          </label>
          <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Save Gateway</button>
        </form>

        <form onSubmit={sendTest} className="space-y-3 rounded-xl border bg-white p-5 shadow-xs">
          <h2 className="font-semibold">Send Test SMS</h2>
          <input required placeholder="Phone (+919876543210)" value={testSms.phone} onChange={(e) => setTestSms({ ...testSms, phone: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
          <textarea rows={3} required value={testSms.message} onChange={(e) => setTestSms({ ...testSms, message: e.target.value })} className="w-full rounded-lg border p-2 text-sm" />
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Send Test SMS</button>
        </form>
      </div>
    </div>
  );
}
