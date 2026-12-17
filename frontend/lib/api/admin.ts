export type UserRole = "user" | "moderator" | "counselor" | "admin";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminOverviewData {
  users: {
    total_users: number;
    active_users: number;
    new_users_7d: number;
    admin_count: number;
    counselor_count: number;
    moderator_count: number;
  };
  sessions: {
    total_sessions: number;
    sessions_7d: number;
  };
  moods: {
    total_moods: number;
    avg_mood_7d: number | null;
  };
  community: {
    active_posts: number;
    hidden_posts: number;
  };
  emotionPulse7d: { dominant_emotion: string; count: number }[];
  safetyAlerts7d: { high_risk_7d: number; critical_risk_7d: number };
  recentAuditLogs: {
    id: string;
    action: string;
    target_type: string;
    target_id: string;
    actor_name: string;
    actor_role: string;
    created_at: string;
  }[];
}

export interface ModerationPostRow {
  id: string;
  anonTag: string;
  content: string;
  reactions: Record<string, number>;
  isActive: boolean;
  createdAt: string;
}

export interface SafetyAlertRow {
  id: string;
  source: string;
  dominantEmotion: string;
  sentimentPolarity: number;
  riskLevel: number;
  triggers: string[];
  createdAt: string;
}

const authHeaders = () => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export async function getAdminOverview(): Promise<{
  success: boolean;
  data: AdminOverviewData;
}> {
  const res = await fetch("/api/admin/overview", { headers: authHeaders() });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Akses ditolak");
  return res.json();
}

export async function getAdminUsers(params?: {
  search?: string;
  role?: string;
}): Promise<{ success: boolean; data: AdminUserRow[] }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.role && params.role !== "all") qs.set("role", params.role);
  const query = qs.toString();
  const res = await fetch(`/api/admin/users${query ? `?${query}` : ""}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Gagal memuat pengguna");
  return res.json();
}

export async function updateAdminUserRole(userId: string, role: UserRole) {
  const res = await fetch(`/api/admin/users/${userId}/role`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ role }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Gagal memperbarui role");
  return res.json();
}

export async function updateAdminUserStatus(userId: string, isActive: boolean) {
  const res = await fetch(`/api/admin/users/${userId}/status`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Gagal memperbarui status");
  return res.json();
}

export async function getAdminModerationPosts(
  status: "all" | "active" | "hidden" = "all"
): Promise<{ success: boolean; data: ModerationPostRow[] }> {
  const res = await fetch(`/api/admin/community/posts?status=${status}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Gagal memuat postingan moderasi");
  return res.json();
}

export async function setAdminPostVisibility(postId: string, isActive: boolean) {
  const res = await fetch(`/api/admin/community/posts/${postId}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) throw new Error("Gagal memperbarui postingan");
  return res.json();
}

export async function getAdminSafetyAlerts(): Promise<{
  success: boolean;
  data: SafetyAlertRow[];
}> {
  const res = await fetch("/api/admin/safety-alerts", {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Gagal memuat log keselamatan");
  return res.json();
}
