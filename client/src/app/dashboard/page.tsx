"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredUser, getToken } from "@/lib/api";

export default function DashboardRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    const user = getStoredUser();
    if (user?.role === "ADMIN") router.replace("/dashboard/admin");
    else if (user?.role === "HR_MANAGER") router.replace("/dashboard/hr");
    else router.replace("/dashboard/employee");
  }, [router]);

  return <div className="p-8 text-sm text-slate-500">Opening your role dashboard...</div>;
}
