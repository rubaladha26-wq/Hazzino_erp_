"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, UserCog, Briefcase, Eye, EyeOff, ArrowRight } from "lucide-react";
import { apiFetch, saveAuth } from "@/lib/api";

export type LoginRole = "ADMIN" | "HR_MANAGER" | "EMPLOYEE";

interface RoleConfig {
  role: LoginRole;
  label: string;
  shortLabel: string;
  subtitle: string;
  demoEmail: string;
  demoPass: string;
  route: string;
  icon: typeof ShieldCheck;
  highlights: string[];
}

const ROLE_CONFIGS: Record<LoginRole, RoleConfig> = {
  ADMIN: {
    role: "ADMIN",
    label: "Admin / Director",
    shortLabel: "Admin",
    subtitle: "Executive visibility across workspaces, workload reports, client links, and audit logs.",
    demoEmail: "admin@gmail.com",
    demoPass: "Admin@123",
    route: "/login/admin",
    icon: ShieldCheck,
    highlights: ["Company-wide Project Health", "Bandwidth & Collision Alerts", "External Client Milestone Links"],
  },
  HR_MANAGER: {
    role: "HR_MANAGER",
    label: "HR Manager",
    shortLabel: "HR Manager",
    subtitle: "Employee onboarding, role assignment, leave approvals, DSR compliance, and IT asset vault.",
    demoEmail: "hr@gmail.com",
    demoPass: "Hr@123",
    route: "/login/hr",
    icon: UserCog,
    highlights: ["Onboarding & Instant Offboarding", "Leave Policies & Approvals", "Attendance & Excel/PDF Exports"],
  },
  EMPLOYEE: {
    role: "EMPLOYEE",
    label: "Employee",
    shortLabel: "Employee",
    subtitle: "Assigned workspaces, deadline-sorted tasks, live timers, leaves with handover, and DSR.",
    demoEmail: "rubalatha@gmail.com",
    demoPass: "Emp@123",
    route: "/login/employee",
    icon: Briefcase,
    highlights: ["Kanban, Priority List & Timer", "Leave Handover Backup Workflow", "Private Notes, To-Dos & Chat"],
  },
};

export default function RoleLoginForm({
  initialRole = "EMPLOYEE",
  lockedRole,
}: {
  initialRole?: LoginRole;
  lockedRole?: LoginRole;
}) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<LoginRole>(lockedRole || initialRole);
  const active = ROLE_CONFIGS[selectedRole];
  const ActiveIcon = active.icon;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function selectTab(role: LoginRole) {
    setSelectedRole(role);
    setError("");
  }

  function fillDemo() {
    setEmail(active.demoEmail);
    setPassword(active.demoPass);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, expectedRole: selectedRole }),
      });
      saveAuth(res.token, res.user);
      if (res.user.mustResetPassword) {
        router.push("/reset-password");
      } else if (res.user.role === "ADMIN") {
        router.push("/dashboard/admin");
      } else if (res.user.role === "HR_MANAGER") {
        router.push("/dashboard/hr");
      } else {
        router.push("/dashboard/employee");
      }
    } catch (err: any) {
      setError(err.message || "Unable to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-emerald-100/70 px-4 py-10 text-slate-900">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-xl shadow-emerald-950/5 md:grid-cols-5">
        {/* Left Role Info Panel (Green) */}
        <div className="flex flex-col justify-between bg-emerald-700 p-8 text-white md:col-span-2">
          <div>
            <div className="text-xl font-bold tracking-tight text-white">Hazzino ERP</div>
            <p className="mt-1 text-xs text-emerald-100">IT Company Employee & Task Management</p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <ActiveIcon className="h-3.5 w-3.5" />
              {active.label} Portal
            </div>

            <p className="mt-4 text-sm leading-relaxed text-emerald-50">{active.subtitle}</p>

            <ul className="mt-6 space-y-2.5 text-xs text-emerald-100">
              {active.highlights.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 border-t border-emerald-600 pt-4 text-xs">
            <div className="font-medium text-emerald-100">Direct Role Portals:</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(ROLE_CONFIGS) as LoginRole[]).map((r) => (
                <Link
                  key={r}
                  href={ROLE_CONFIGS[r].route}
                  className={`rounded-md border px-2.5 py-1 font-medium transition ${
                    selectedRole === r
                      ? "border-white bg-white text-emerald-800"
                      : "border-emerald-500/60 text-emerald-100 hover:border-white hover:bg-emerald-600"
                  }`}
                >
                  {ROLE_CONFIGS[r].shortLabel}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Form (White & Green) */}
        <div className="bg-white p-8 md:col-span-3">
          {!lockedRole && (
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-1">
              {(Object.keys(ROLE_CONFIGS) as LoginRole[]).map((roleKey) => {
                const cfg = ROLE_CONFIGS[roleKey];
                const Icon = cfg.icon;
                const isSelected = selectedRole === roleKey;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => selectTab(roleKey)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-emerald-800 hover:bg-emerald-100/80"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6">
            <h1 className="text-xl font-bold text-slate-900">Sign in as {active.label}</h1>
            <p className="mt-1 text-xs text-slate-500">Enter your official company email and password.</p>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">Official Email</label>
              <input
                type="email"
                required
                placeholder={active.demoEmail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? "Signing in..." : `Sign In to ${active.shortLabel} Portal`}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
            <div>
              <div className="font-semibold text-emerald-900">Demo {active.shortLabel} Credentials</div>
              <div className="mt-0.5 font-mono text-[11px] text-emerald-700">
                {active.demoEmail} / {active.demoPass}
              </div>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
            >
              Fill
            </button>
          </div>

          {lockedRole && (
            <div className="mt-4 text-center text-xs">
              <Link href="/login" className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline">
                Switch role portal (Admin / HR / Employee)
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
