export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

export interface AuthUser {
  id: string;
  employeeId: string;
  fullName: string;
  email: string;
  role: "ADMIN" | "HR_MANAGER" | "EMPLOYEE";
  department: string;
  designation: string;
  mustResetPassword?: boolean;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("erp_token");
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("erp_user");
  return raw ? JSON.parse(raw) : null;
}

export function saveAuth(token: string, user: AuthUser) {
  localStorage.setItem("erp_token", token);
  localStorage.setItem("erp_user", JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem("erp_token");
  localStorage.removeItem("erp_user");
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== "/auth/login" && typeof window !== "undefined") {
    clearAuth();
    window.location.href = "/login";
    throw new Error(data.error || "Unauthorized");
  }
  if (res.status === 403 && data.error === "PASSWORD_RESET_REQUIRED" && typeof window !== "undefined") {
    window.location.href = "/reset-password";
    throw new Error("Password reset required");
  }

  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data as T;
}
