"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Calendar,
  RefreshCw,
  ArrowRight,
  LineChart,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getWeeklyMoodPattern } from "@/lib/api/features";

interface PatternData {
  summary: string;
  worstDayOfWeek: { name: string; avg: number } | null;
  bestDayOfWeek: { name: string; avg: number } | null;
  worstTimeOfDay: { hour: number; label?: string; avg: number } | null;
  bestTimeOfDay: { hour: number; label?: string; avg: number } | null;
  helpfulActivities: string[];
  thisWeekAvg: number | null;
  lastWeekAvg: number | null;
  totalMoodEntries: number;
  triggers?: { topic: string; dominantEmotion: string }[];
  generatedAt: string;
}

const HOUR_LABEL: Record<number, string> = {
  0: "tengah malam",
  6: "pagi-pagi",
  9: "pagi",
  12: "siang",
  15: "sore awal",
  18: "sore",
  21: "malam",
};

function ScorePill({ score }: { score: number }) {
  const cls =
    score >= 68
      ? "bg-[#D8F3DC] text-[#1B4332] dark:bg-[#1D3B2C] dark:text-[#D8F3DC]"
      : score >= 45
      ? "bg-secondary text-foreground"
      : "bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200";

  return (
    <span className={`inline-block font-semibold rounded-full px-2.5 py-0.5 text-xs ${cls}`}>
      {Math.round(score)}/100
    </span>
  );
}

export function MoodPatternInsights() {
  const [data, setData] = useState<PatternData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPatterns = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await getWeeklyMoodPattern(isRefresh);
      setData(res.data);
    } catch {
      /* graceful fallback */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPatterns();
  }, [loadPatterns]);

  const weekTrend =
    data?.thisWeekAvg != null && data?.lastWeekAvg != null
      ? data.thisWeekAvg - data.lastWeekAvg
      : null;

  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <LineChart className="w-4 h-4 text-primary" />
            Pola Suasana Hati
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="h-16 bg-muted/60 rounded-2xl animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-16 bg-muted/60 rounded-2xl animate-pulse" />
            <div className="h-16 bg-muted/60 rounded-2xl animate-pulse" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  return (
    <Card className="hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <LineChart className="w-4 h-4 text-primary" />
            Pola Suasana Hati
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {data.totalMoodEntries} catatan
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7"
              onClick={() => loadPatterns(true)}
              disabled={refreshing}
              title="Perbarui pola"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-4 bg-[#E9F5EC]/70 dark:bg-[#172B22] border border-primary/15"
        >
          <p className="text-sm text-foreground leading-relaxed">{data.summary}</p>
        </motion.div>

        {weekTrend !== null && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-background border border-border/80">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-primary">
                {weekTrend > 2 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : weekTrend < -2 ? (
                  <TrendingDown className="w-4 h-4 text-amber-600" />
                ) : (
                  <Minus className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Minggu ini vs minggu lalu</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <ScorePill score={data.thisWeekAvg!} />
                  <span className="text-xs text-muted-foreground">dari</span>
                  <ScorePill score={data.lastWeekAvg!} />
                </div>
              </div>
            </div>
            {Math.abs(weekTrend) >= 1 && (
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  weekTrend > 0
                    ? "bg-[#D8F3DC] text-[#1B4332]"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {weekTrend > 0 ? "+" : ""}
                {Math.round(weekTrend)} poin
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {data.bestDayOfWeek && (
            <div className="p-3.5 rounded-2xl bg-background border border-border/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                Hari paling tenang
              </div>
              <p className="font-semibold text-sm text-foreground">
                {data.bestDayOfWeek.name}
              </p>
              <ScorePill score={data.bestDayOfWeek.avg} />
            </div>
          )}
          {data.worstDayOfWeek && (
            <div className="p-3.5 rounded-2xl bg-background border border-border/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                Hari perlu jeda
              </div>
              <p className="font-semibold text-sm text-foreground">
                {data.worstDayOfWeek.name}
              </p>
              <ScorePill score={data.worstDayOfWeek.avg} />
            </div>
          )}
          {data.worstTimeOfDay && (
            <div className="p-3.5 rounded-2xl bg-background border border-border/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="w-3.5 h-3.5 text-primary" />
                Waktu rentan
              </div>
              <p className="font-semibold text-sm text-foreground capitalize">
                {data.worstTimeOfDay.label ??
                  HOUR_LABEL[data.worstTimeOfDay.hour] ??
                  `${data.worstTimeOfDay.hour}:00`}
              </p>
              <ScorePill score={data.worstTimeOfDay.avg} />
            </div>
          )}
        </div>

        <div className="pt-1 flex items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(data.triggers || []).slice(0, 2).map((t) => (
              <span
                key={t.topic}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-secondary text-primary"
              >
                #{t.topic}
              </span>
            ))}
          </div>
          <Link
            href="/insights"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline ml-auto"
          >
            Lihat grafik lengkap
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
