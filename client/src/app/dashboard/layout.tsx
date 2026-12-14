"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  CalendarOff,
  MessageSquare,
  CheckSquare,
  Users,
  LogOut,
  Video,
  ShieldCheck,
  UserCog,
  ListTodo,
  Kanban,
  Flame,
  Receipt,
  FileSignature,
  Landmark,
  Wallet,
  FileSpreadsheet,
  CreditCard,
  History,
  Settings,
  MessageCircleCode,
  Tag,
} from "lucide-react";
import { apiFetch, AuthUser, clearAuth, getStoredUser, getToken } from "@/lib/api";
import TimeTrackerBar from "@/components/TimeTrackerBar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    setUser(getStoredUser());
  }, [router]);

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    clearAuth();
    router.push("/login");
  }

  const nav: Array<{ href: string; label: string; icon: any }> = [];

  if (user?.role === "ADMIN") {
    nav.push({ href: "/dashboard/admin", label: "Admin Dashboard", icon: ShieldCheck });
    nav.push({ href: "/dashboard/hr", label: "HR Console", icon: UserCog });
  } else if (user?.role === "HR_MANAGER") {
    nav.push({ href: "/dashboard/hr", label: "HR Dashboard", icon: UserCog });
  } else {
    nav.push(
      { href: "/dashboard/employee", label: "Employee Dashboard", icon: LayoutDashboard },
      { href: "/dashboard/tasks", label: "Tasks", icon: ListTodo },
      { href: "/dashboard/status", label: "Status", icon: Kanban },
      { href: "/dashboard/priorities", label: "Priorities", icon: Flame }
    );
  }

  nav.push(
    { href: "/dashboard/workspaces", label: "Workspaces", icon: FolderKanban },
    { href: "/dashboard/leaves", label: "Leaves & Handover", icon: CalendarOff },
    { href: "/dashboard/chat", label: "Chat & Channels", icon: MessageSquare },
    { href: "/dashboard/meetings", label: "Meetings & MoM", icon: Video },
    { href: "/dashboard/personal", label: "Notes & To-Dos", icon: CheckSquare },
    { href: "/dashboard/directory", label: "Directory & Skills", icon: Users }
  );

  if (user?.role === "HR_MANAGER" || user?.role === "ADMIN") {
    nav.push(
      { href: "/dashboard/users", label: "Users", icon: Users },
      { href: "/dashboard/payslips", label: "Payslips", icon: Receipt },
      { href: "/dashboard/contracts", label: "Client Contracts", icon: FileSignature },
      { href: "/dashboard/finance", label: "Finance", icon: Landmark },
      { href: "/dashboard/expenses", label: "Expenses", icon: Wallet },
      { href: "/dashboard/invoices", label: "Estimates / Invoices", icon: FileSpreadsheet },
      { href: "/dashboard/payments", label: "Payments", icon: CreditCard },
      { href: "/dashboard/activity-log", label: "Activity Log", icon: History },
      { href: "/dashboard/tags", label: "Tags (Favourite)", icon: Tag },
      { href: "/dashboard/sms-gateway", label: "SMS Gateway", icon: MessageCircleCode },
      { href: "/dashboard/settings", label: "Settings", icon: Settings }
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex h-screen sticky top-0 w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100">
        <div className="border-b border-slate-800 px-5 py-4">
          <div className="text-lg font-bold tracking-tight">Hazzino ERP</div>
          {user && (
            <div className="mt-1 text-xs text-slate-400">
              {user.fullName} · <span className="text-indigo-400">{user.role}</span>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <main className="flex-1 p-6 pb-10">{children}</main>
        <TimeTrackerBar />
      </div>
    </div>
  );
}
