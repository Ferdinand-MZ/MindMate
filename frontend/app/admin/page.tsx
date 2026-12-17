"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  ShieldCheck,
  MessageSquare,
  AlertTriangle,
  Eye,
  EyeOff,
  Search,
  RefreshCw,
  Lock,
  Activity,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Container } from "@/components/ui/container";
import { useSession } from "@/lib/contexts/session-context";
import {
  getAdminOverview,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  getAdminModerationPosts,
  setAdminPostVisibility,
  getAdminSafetyAlerts,
  type AdminOverviewData,
  type AdminUserRow,
  type ModerationPostRow,
  type SafetyAlertRow,
  type UserRole,
} from "@/lib/api/admin";

type AdminTab = "overview" | "users" | "moderation" | "safety";

const ROLE_LABELS: Record<UserRole, string> = {
  user: "Pengguna",
  moderator: "Moderator",
  counselor: "Konselor",
  admin: "Admin",
};

const EMOTION_LABELS: Record<string, string> = {
  joy: "Bahagia",
  calm: "Tenang",
  sadness: "Sedih",
  anxiety: "Cemas",
  anger: "Marah",
  exhaustion: "Lelah",
  neutral: "Netral",
};

export default function AdminPage() {
  const { user, isAuthenticated, hasStaffAccess, loading: authLoading } = useSession();
  const router = useRouter();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [posts, setPosts] = useState<ModerationPostRow[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlertRow[]>([]);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [postFilter, setPostFilter] = useState<"all" | "active" | "hidden">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = user?.role === "admin";
  const canModerate = user?.role === "admin" || user?.role === "moderator";
  const canViewSafety = user?.role === "admin" || user?.role === "counselor";

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/admin");
    }
  }, [authLoading, isAuthenticated, router]);

  const loadCurrentTab = useCallback(async () => {
    if (!hasStaffAccess) return;
    setLoading(true);
    setNotice(null);
    try {
      if (tab === "overview") {
        const res = await getAdminOverview();
        setOverview(res.data);
      } else if (tab === "users" && isAdmin) {
        const res = await getAdminUsers({ search, role: roleFilter });
        setUsers(res.data);
      } else if (tab === "moderation" && canModerate) {
        const res = await getAdminModerationPosts(postFilter);
        setPosts(res.data);
      } else if (tab === "safety" && canViewSafety) {
        const res = await getAdminSafetyAlerts();
        setAlerts(res.data);
      }
    } catch (err: any) {
      setNotice(err?.message || "Gagal memuat data panel.");
    } finally {
      setLoading(false);
    }
  }, [tab, hasStaffAccess, isAdmin, canModerate, canViewSafety, search, roleFilter, postFilter]);

  useEffect(() => {
    if (isAuthenticated && hasStaffAccess) {
      loadCurrentTab();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, hasStaffAccess, authLoading, loadCurrentTab]);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    setBusyId(userId);
    setNotice(null);
    try {
      await updateAdminUserRole(userId, newRole);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
      );
      setNotice("Role pengguna berhasil diperbarui.");
    } catch (err: any) {
      setNotice(err?.message || "Gagal memperbarui role.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (target: AdminUserRow) => {
    setBusyId(target.id);
    setNotice(null);
    try {
      await updateAdminUserStatus(target.id, !target.isActive);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, isActive: !target.isActive } : u
        )
      );
      setNotice(
        !target.isActive
          ? "Akun diaktifkan kembali."
          : "Akun dinonaktifkan dan sesi dicabut."
      );
    } catch (err: any) {
      setNotice(err?.message || "Gagal memperbarui status akun.");
    } finally {
      setBusyId(null);
    }
  };

  const handleModeratePost = async (post: ModerationPostRow) => {
    setBusyId(post.id);
    try {
      await setAdminPostVisibility(post.id, !post.isActive);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, isActive: !post.isActive } : p
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || !isAuthenticated) return null;

  if (!hasStaffAccess) {
    return (
      <div className="min-h-screen bg-background pt-28 pb-20 px-4">
        <Container className="max-w-lg">
          <Card className="p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center mx-auto text-primary">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              Akses Khusus Pengelola
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Halaman ini hanya tersedia untuk akun dengan peran{" "}
              <strong>Admin</strong>, <strong>Konselor</strong>, atau{" "}
              <strong>Moderator</strong>.
            </p>
            <Button onClick={() => router.push("/dashboard")} className="rounded-full">
              Kembali ke Beranda
            </Button>
          </Card>
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <Container className="max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Panel Pengelola · {ROLE_LABELS[user!.role]}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Konsol Admin MindMate
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Pantau kesehatan platform, kelola peran pengguna, moderasi komunitas anonim, dan awasi sinyal keselamatan secara anonim.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadCurrentTab}
            disabled={loading}
            className="rounded-full w-fit"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Muat Ulang
          </Button>
        </div>

        {/* Privacy boundary guarantee */}
        <div className="rounded-2xl bg-[#E9F5EC]/70 dark:bg-[#172B22] border border-primary/15 px-5 py-3.5 flex items-center gap-3 text-xs text-foreground">
          <Lock className="w-4 h-4 text-primary shrink-0" />
          <span>
            <strong>Prinsip Privasi Klinis:</strong> Konsol ini hanya menampilkan metrik agregat, manajemen peran, postingan komunitas publik, dan log keselamatan teranonimkan. Isi obrolan terapi dan jurnal pribadi pengguna tidak pernah ditampilkan di sini.
          </span>
        </div>

        {/* Role-aware Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("overview")}
            className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
              tab === "overview"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:text-foreground"
            }`}
          >
            Ringkasan Platform
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab("users")}
              className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                tab === "users"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              Pengguna & Role
            </button>
          )}
          {canModerate && (
            <button
              type="button"
              onClick={() => setTab("moderation")}
              className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                tab === "moderation"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              Moderasi Komunitas
            </button>
          )}
          {canViewSafety && (
            <button
              type="button"
              onClick={() => setTab("safety")}
              className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                tab === "safety"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              Triase Keselamatan (Anonim)
            </button>
          )}
        </div>

        {notice && (
          <div className="rounded-2xl bg-card border border-border px-4 py-3 text-xs font-medium text-foreground">
            {notice}
          </div>
        )}

        {/* TAB 1: Overview */}
        {tab === "overview" && (
          loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
              ))}
            </div>
          ) : overview ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-5 space-y-2">
                    <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-primary">
                      <Users className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {overview.users.total_users}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Total Pengguna (+{overview.users.new_users_7d} minggu ini)
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5 space-y-2">
                    <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-primary">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {overview.sessions.sessions_7d}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Sesi Obrolan 7 Hari ({overview.sessions.total_sessions} total)
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5 space-y-2">
                    <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-primary">
                      <Activity className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {overview.moods.avg_mood_7d ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Rata-rata Mood Komunitas (7 hari)
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5 space-y-2">
                    <div className="w-9 h-9 rounded-xl bg-amber-100/80 dark:bg-amber-950/50 flex items-center justify-center text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {overview.safetyAlerts7d.high_risk_7d}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Kartu Keselamatan Terpicu 7 Hari ({overview.safetyAlerts7d.critical_risk_7d} kritis)
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Denyut Emosi 7 Hari (Agregat)</CardTitle>
                    <CardDescription>
                      Distribusi emosi anonim dari klasifikasi ML di seluruh sistem.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {overview.emotionPulse7d.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-6 text-center">
                        Belum ada log emosi dalam 7 hari terakhir.
                      </p>
                    ) : (
                      overview.emotionPulse7d.map((item) => (
                        <div
                          key={item.dominant_emotion}
                          className="flex items-center justify-between text-sm py-1.5 border-b border-border/50 last:border-0"
                        >
                          <span className="font-medium text-foreground">
                            {EMOTION_LABELS[item.dominant_emotion] || item.dominant_emotion}
                          </span>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-secondary text-primary">
                            {item.count} interaksi
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Log Audit Pengelola Terbaru</CardTitle>
                    <CardDescription>
                      Setiap perubahan role dan moderasi tercatat otomatis untuk akuntabilitas.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {overview.recentAuditLogs.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-6 text-center">
                        Belum ada aktivitas admin yang tercatat.
                      </p>
                    ) : (
                      overview.recentAuditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl bg-background border border-border/70 px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-foreground">{log.actor_name}</span>{" "}
                            <span className="text-muted-foreground">· {log.action}</span>
                          </div>
                          <span className="text-muted-foreground shrink-0">
                            {new Date(log.created_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : null
        )}

        {/* TAB 2: Users & Role Management (Admin only) */}
        {tab === "users" && isAdmin && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Manajemen Pengguna & Peran</CardTitle>
                  <CardDescription>
                    Atur peran Pengguna, Moderator, Konselor, atau Admin.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama atau email..."
                      className="pl-9 h-9 rounded-full text-xs w-52 bg-background"
                    />
                  </div>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-9 rounded-full border border-border bg-background px-3 text-xs text-foreground"
                  >
                    <option value="all">Semua Role</option>
                    <option value="user">Pengguna</option>
                    <option value="moderator">Moderator</option>
                    <option value="counselor">Konselor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 rounded-xl bg-muted/60 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th className="py-2.5 pr-4 font-medium">Pengguna</th>
                        <th className="py-2.5 pr-4 font-medium">Role</th>
                        <th className="py-2.5 pr-4 font-medium">Status</th>
                        <th className="py-2.5 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-background/60">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-foreground">{u.name}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <select
                              value={u.role}
                              disabled={busyId === u.id || u.id === user?.id}
                              onChange={(e) =>
                                handleRoleChange(u.id, e.target.value as UserRole)
                              }
                              className="h-8 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground"
                            >
                              <option value="user">Pengguna</option>
                              <option value="moderator">Moderator</option>
                              <option value="counselor">Konselor</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${
                                u.isActive
                                  ? "bg-secondary text-primary"
                                  : "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
                              }`}
                            >
                              {u.isActive ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" /> Aktif
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3" /> Nonaktif
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {u.id !== user?.id && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === u.id}
                                onClick={() => handleToggleActive(u)}
                                className="rounded-full h-8 text-xs"
                              >
                                {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 3: Community Moderation */}
        {tab === "moderation" && canModerate && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Moderasi Papan Komunitas</CardTitle>
                  <CardDescription>
                    Sembunyikan atau pulihkan cerita anonim agar komunitas tetap aman dan suportif.
                  </CardDescription>
                </div>
                <div className="flex gap-1.5">
                  {(["all", "active", "hidden"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setPostFilter(f)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                        postFilter === f
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-border"
                      }`}
                    >
                      {f === "all" ? "Semua" : f === "active" ? "Tayang" : "Disembunyikan"}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="h-32 rounded-2xl bg-muted/60 animate-pulse" />
              ) : posts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Tidak ada postingan untuk filter ini.
                </p>
              ) : (
                posts.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-2xl border border-border/80 bg-background/60 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono font-medium text-foreground">
                          {post.anonTag}
                        </span>
                        <span>·</span>
                        <span>
                          {new Date(post.createdAt).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            post.isActive
                              ? "bg-secondary text-primary"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {post.isActive ? "Tayang" : "Disembunyikan"}
                        </span>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">
                        {post.content}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === post.id}
                      onClick={() => handleModeratePost(post)}
                      className="rounded-full shrink-0 text-xs"
                    >
                      {post.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 mr-1.5" /> Sembunyikan
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 mr-1.5" /> Pulihkan
                        </>
                      )}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 4: De-identified Safety Alerts */}
        {tab === "safety" && canViewSafety && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Monitor Sinyal Keselamatan (Teranonimkan)
              </CardTitle>
              <CardDescription>
                Rekam kejadian saat model deteksi risiko ML memicu Kartu Keselamatan (risk level ≥ 6), tanpa menyertakan identitas atau teks mentah pengguna.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="h-32 rounded-2xl bg-muted/60 animate-pulse" />
              ) : alerts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Tidak ada sinyal risiko tinggi yang tercatat belakangan ini.
                </p>
              ) : (
                alerts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl border border-border/80 bg-background/60 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                            a.riskLevel >= 8
                              ? "bg-[#FFF1F2] text-[#9F1239] border border-[#C1121F]/20"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          Risiko {a.riskLevel}/10
                        </span>
                        <span className="text-xs font-medium text-foreground capitalize">
                          Sumber: {a.source} · Emosi:{" "}
                          {EMOTION_LABELS[a.dominantEmotion] || a.dominantEmotion}
                        </span>
                      </div>
                      {a.triggers.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {a.triggers.map((t) => (
                            <span
                              key={t}
                              className="text-[11px] px-2 py-0.5 rounded-full bg-secondary text-primary"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </Container>
    </div>
  );
}
