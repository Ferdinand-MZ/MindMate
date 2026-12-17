"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Clock,
  RefreshCw,
  AlertCircle,
  Bookmark,
  MessageSquare,
  HeartHandshake,
  LineChart,
} from "lucide-react";
import { TactileIcon } from "@/components/ui/tactile-icon";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { useSession } from "@/lib/contexts/session-context";
import {
  getMlInsights,
  getConversationMemories,
  type FullMoodAnalytics,
  type ConversationMemoryItem,
} from "@/lib/api/features";
import { MoodForecastChart } from "@/components/ml/mood-forecast-chart";
import { CopingRecommenderCard } from "@/components/ml/coping-recommender-card";
import { ProgressReport } from "@/components/wellness/progress-report";

const RANGE_OPTIONS = [
  { days: 14, label: "14 Hari" },
  { days: 28, label: "28 Hari" },
  { days: 60, label: "60 Hari" },
];

export default function InsightsPage() {
  const { isAuthenticated, loading: authLoading } = useSession();
  const router = useRouter();

  const [days, setDays] = useState(28);
  const [analytics, setAnalytics] = useState<FullMoodAnalytics | null>(null);
  const [memories, setMemories] = useState<ConversationMemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/insights");
    }
  }, [authLoading, isAuthenticated, router]);

  const loadData = useCallback(
    async (selectedDays: number, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [insightsRes, memRes] = await Promise.all([
          getMlInsights(selectedDays),
          getConversationMemories().catch(() => ({ success: true, data: [] })),
        ]);
        setAnalytics(insightsRes.data);
        setMemories(memRes.data || []);
      } catch {
        // graceful empty state
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (isAuthenticated) loadData(days);
  }, [isAuthenticated, days, loadData]);

  if (authLoading || !isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <Container className="max-w-6xl space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full">
              Wawasan Emosi & Pola
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Memahami Ritme Perasaanmu
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl leading-relaxed">
              Ringkasan tenang dari tren suasana hati, pemicu yang sering muncul di jurnal, serta hal-hal kecil yang terbukti membantumu.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex bg-card border border-border rounded-full p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  onClick={() => setDays(opt.days)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    days === opt.days
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => loadData(days, true)}
              disabled={refreshing}
              title="Perbarui data"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* Loading skeleton */}
        {loading ? (
          <div className="space-y-6">
            <div className="h-28 rounded-3xl bg-card border border-border animate-pulse" />
            <div className="h-72 rounded-3xl bg-card border border-border animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-56 rounded-3xl bg-card border border-border animate-pulse" />
              <div className="h-56 rounded-3xl bg-card border border-border animate-pulse" />
            </div>
          </div>
        ) : !analytics ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-base font-semibold text-foreground">
                Belum dapat memuat wawasan saat ini
              </p>
              <p className="text-sm text-muted-foreground">
                Coba muat ulang halaman ini dalam beberapa saat.
              </p>
              <Button onClick={() => loadData(days)} className="rounded-full">
                Muat Ulang
              </Button>
            </CardContent>
          </Card>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-8"
          >
            {/* Gentle Headline Insight Banner */}
            <Card className="bg-[#E9F5EC]/70 dark:bg-[#162820] border-primary/15 shadow-none">
              <CardContent className="p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Ringkasan Lembut
                  </p>
                  <p className="text-base sm:text-lg font-medium text-foreground leading-relaxed">
                    {analytics.headlineInsight}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="px-4 py-3 rounded-2xl bg-card border border-border flex items-center gap-3 min-w-[138px]">
                    <TactileIcon icon={LineChart} tone="emerald" size="sm" />
                    <div>
                      <p className="text-[11px] text-muted-foreground">Minggu Ini</p>
                      <p className="text-xl font-bold text-foreground leading-tight">
                        {analytics.thisWeekAvg ?? "—"}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 py-3 rounded-2xl bg-card border border-border flex items-center gap-3 min-w-[144px]">
                    <TactileIcon
                      icon={
                        analytics.trendDirection === "improving"
                          ? TrendingUp
                          : analytics.trendDirection === "dipping"
                          ? TrendingDown
                          : Minus
                      }
                      tone={analytics.trendDirection === "dipping" ? "amber" : "indigo"}
                      size="sm"
                    />
                    <div>
                      <p className="text-[11px] text-muted-foreground">Arah Tren</p>
                      <p className="text-sm font-semibold text-foreground leading-tight mt-0.5">
                        {analytics.trendDirection === "improving"
                          ? "Membaik"
                          : analytics.trendDirection === "dipping"
                          ? "Melandai"
                          : "Stabil"}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Anomaly / Gentle Check-in Banner (Soft Amber) */}
            {analytics.anomalies.length > 0 && (
              <div className="rounded-2xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/30 p-5 flex items-start gap-3.5">
                <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                    Catatan Perubahan Mendadak
                  </h3>
                  {analytics.anomalies.map((anom) => (
                    <p
                      key={anom.date}
                      className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed"
                    >
                      {anom.message} Tidak apa-apa kalau beberapa hari terasa lebih berat — jadikan ini pengingat untuk beristirahat sejenak.
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Main Mood Trend + 3-Day Forecast Chart */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Tren Suasana Hati & Prediksi 3 Hari
                    </CardTitle>
                    <CardDescription>
                      Menggabungkan rata-rata bergerak 7 hari (EMA) dan pola hari dalam seminggu dari {analytics.totalMoodEntries} catatan.
                    </CardDescription>
                  </div>
                  {analytics.forecast3Days.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 text-xs bg-secondary text-primary font-medium px-3 py-1.5 rounded-full w-fit">
                      Besok diprediksi sekitar{" "}
                      <strong>{analytics.forecast3Days[0].predictedScore}/100</strong>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-2">
                <MoodForecastChart
                  dailySeries={analytics.dailySeries}
                  forecast3Days={analytics.forecast3Days}
                />
              </CardContent>
            </Card>

            {/* 2-Column Grid: Emotion Breakdown + Day-of-Week Rhythm */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Granular Emotion Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Spektrum Emosi Terdeteksi
                  </CardTitle>
                  <CardDescription>
                    Distribusi emosi dari obrolan, jurnal, dan check-in suasana hatimu.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {analytics.emotionBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">
                      Belum ada data emosi yang cukup. Mulailah menulis jurnal atau berbincang dengan MindMate.
                    </p>
                  ) : (
                    analytics.emotionBreakdown.map((item) => (
                      <div key={item.emotion} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-medium text-foreground">
                            {item.label}
                          </span>
                          <span className="text-muted-foreground font-medium">
                            {item.percentage}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2D6A4F] dark:bg-[#74C69D] transition-all duration-500"
                            style={{ width: `${Math.max(4, item.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Day-of-Week & Time-of-Day Calm Heatmap */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Ritme Harian & Mingguan
                  </CardTitle>
                  <CardDescription>
                    Hari dan jam di mana perasaanmu biasanya paling tenang atau paling rentan.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid grid-cols-7 gap-2">
                    {analytics.dayOfWeekProfile.map((d) => {
                      const hasData = d.avg !== null;
                      const pillBg = !hasData
                        ? "bg-muted/50 text-muted-foreground"
                        : d.avg! >= 70
                        ? "bg-[#D8F3DC] dark:bg-[#1D3B2C] text-[#1B4332] dark:text-[#D8F3DC]"
                        : d.avg! >= 50
                        ? "bg-[#E9F5EC] dark:bg-[#172B22] text-foreground"
                        : "bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200/70";
                      return (
                        <div
                          key={d.day}
                          className={`rounded-2xl p-2.5 text-center transition-colors ${pillBg}`}
                        >
                          <p className="text-[11px] font-medium">{d.shortName}</p>
                          <p className="text-sm font-bold mt-1">
                            {hasData ? d.avg : "–"}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded-2xl bg-background border border-border p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        Hari paling nyaman
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {analytics.bestDayOfWeek
                          ? `${analytics.bestDayOfWeek.name} (${analytics.bestDayOfWeek.avg})`
                          : "Belum cukup data"}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-background border border-border p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        Waktu paling rentan
                      </div>
                      <p className="text-sm font-semibold text-foreground capitalize">
                        {analytics.worstTimeOfDay
                          ? `${analytics.worstTimeOfDay.label} (${analytics.worstTimeOfDay.avg})`
                          : "Belum cukup data"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Trigger Extraction + Conversation Memories */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Extracted Journal & Mood Triggers */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-primary" />
                    Topik & Pemicu yang Sering Muncul
                  </CardTitle>
                  <CardDescription>
                    Diekstrak otomatis (TF-IDF) dari jurnal dan catatan mood untuk membantu refleksimu.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analytics.triggers.length === 0 ? (
                    <div className="rounded-2xl bg-background border border-border p-6 text-center text-sm text-muted-foreground">
                      Tulis catatan singkat saat check-in mood atau isi jurnal harian agar MindMate bisa mengenali topik pemicumu.
                    </div>
                  ) : (
                    analytics.triggers.map((t) => (
                      <div
                        key={t.topic}
                        className="rounded-2xl bg-background/70 border border-border/80 p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-foreground capitalize">
                            {t.topic}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-secondary text-primary font-medium">
                            {t.dominantEmotion} · {t.mentions}x
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {t.explanation}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Conversation Memory Transparency (RAG Memory) */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-primary" />
                    Memori Pendampingan MindMate
                  </CardTitle>
                  <CardDescription>
                    Ringkasan momen dan teknik coping yang diingat MindMate agar setiap obrolan terasa lebih personal.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {memories.length === 0 ? (
                    <div className="rounded-2xl bg-background border border-border p-6 text-center space-y-3">
                      <MessageSquare className="w-6 h-6 text-muted-foreground mx-auto" />
                      <p className="text-sm text-muted-foreground">
                        Saat kamu mengobrol dan menemukan teknik yang cocok, MindMate akan menyimpannya sebagai ringkasan lembut di sini.
                      </p>
                    </div>
                  ) : (
                    memories.slice(0, 4).map((mem) => (
                      <div
                        key={mem.id}
                        className="rounded-2xl bg-background/70 border border-border/80 p-4 space-y-2"
                      >
                        <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                          {mem.summary}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {mem.helpfulTechniques.map((tech) => (
                            <span
                              key={tech}
                              className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-primary"
                            >
                              {tech}
                            </span>
                          ))}
                          <span className="text-[11px] text-muted-foreground ml-auto">
                            {new Date(mem.createdAt).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Adaptive Coping Recommender + Monthly Progress Report */}
            <CopingRecommenderCard />
            <ProgressReport />
          </motion.div>
        )}
      </Container>
    </div>
  );
}
