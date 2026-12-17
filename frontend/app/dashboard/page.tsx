"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  MessageCircle,
  BookOpen,
  LineChart,
  ClipboardCheck,
  ArrowRight,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { AnxietyGames } from "@/components/games/anxiety-games";
import { CBTQuiz } from "@/components/insights/cbt-form";
import { InsightCard } from "@/components/insights/insights-card";
import { StreakCounter } from "@/components/streak/streak-counter";
import { MoodPatternInsights } from "@/components/mood/mood-pattern-insights";
import { ProgressReport } from "@/components/wellness/progress-report";
import { MoodCheckinCard } from "@/components/ml/mood-checkin-card";
import { CopingRecommenderCard } from "@/components/ml/coping-recommender-card";
import { useSession } from "@/lib/contexts/session-context";
import { getInsightHistory } from "@/lib/api/insight";
import { TactileIcon } from "@/components/ui/tactile-icon";

interface Insight {
  id: string;
  userId: string;
  name: string;
  description: string;
  symptoms: string[];
  solution: string[];
  timestamp: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useSession();

  const [mounted, setMounted] = useState(false);
  const [insights, setInsights] = useState<
    {
      name: string;
      description: string;
      symptoms: string[];
      solution: string[];
      timestamp: string | Date;
    }[]
  >([]);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const INSIGHTS_CACHE_KEY = `insights_${user?.id || "anonymous"}`;

  const loadCBTInsights = useCallback(async () => {
    try {
      const response = await getInsightHistory({ limit: 3 });
      const cbtInsights = (response.data || []).map((insight: Insight) => ({
        name: insight.name,
        description: insight.description,
        symptoms: insight.symptoms,
        solution: insight.solution,
        timestamp: insight.timestamp,
      }));
      setInsights(cbtInsights);
      localStorage.setItem(INSIGHTS_CACHE_KEY, JSON.stringify(cbtInsights));
    } catch {
      const cached = localStorage.getItem(INSIGHTS_CACHE_KEY);
      if (cached) setInsights(JSON.parse(cached));
    }
  }, [INSIGHTS_CACHE_KEY]);

  useEffect(() => {
    setMounted(true);
    const cached = localStorage.getItem(INSIGHTS_CACHE_KEY);
    if (cached) {
      try {
        setInsights(JSON.parse(cached));
      } catch {
        // ignore invalid cache
      }
    }
  }, [INSIGHTS_CACHE_KEY]);

  useEffect(() => {
    if (user?.id) loadCBTInsights();
  }, [user?.id, loadCBTInsights]);

  if (!mounted || authLoading) {
    return (
      <div className="min-h-screen bg-background pt-24 pb-16">
        <Container className="max-w-6xl space-y-6">
          <div className="h-14 w-64 rounded-2xl bg-card border border-border animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
            ))}
          </div>
          <div className="h-64 rounded-3xl bg-card border border-border animate-pulse" />
        </Container>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const todayFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-background">
      <Container className="max-w-6xl pt-24 pb-20 space-y-8">
        {/* Warm Personal Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground capitalize">
              {todayFormatted}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {getGreeting()}, {user?.name?.split(" ")[0] || "teman"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Ambil napas sebentar. Apa yang paling dibutuhkan pikiranmu hari ini?
            </p>
          </div>
        </motion.div>

        {/* Airbnb-style Quick Action Cards with distinct soft 3D icons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => router.push("/therapy")}
            className="group text-left rounded-2xl bg-card border border-border/80 p-5 shadow-sm hover:shadow-md hover:border-teal-500/35 transition-all flex flex-col justify-between gap-5"
          >
            <TactileIcon icon={MessageCircle} tone="teal" size="md" interactive />
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="font-semibold text-base text-foreground">Mulai Obrolan</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Lanjutkan atau buat sesi baru
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-teal-600 dark:group-hover:text-teal-300 group-hover:translate-x-1 transition-all" />
            </div>
          </button>

          <Link
            href="/journal"
            className="group rounded-2xl bg-card border border-border/80 p-5 shadow-sm hover:shadow-md hover:border-amber-500/35 transition-all flex flex-col justify-between gap-5"
          >
            <TactileIcon icon={BookOpen} tone="amber" size="md" interactive />
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="font-semibold text-base text-foreground">Jurnal Harian</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tulis refleksi terpandu
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-amber-600 dark:group-hover:text-amber-300 group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          <Link
            href="/insights"
            className="group rounded-2xl bg-card border border-border/80 p-5 shadow-sm hover:shadow-md hover:border-indigo-500/35 transition-all flex flex-col justify-between gap-5"
          >
            <TactileIcon icon={LineChart} tone="indigo" size="md" interactive />
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="font-semibold text-base text-foreground">Wawasan & Tren</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Grafik mood & pemicu
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-300 group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setIsQuizOpen(true)}
            className="group text-left rounded-2xl bg-card border border-border/80 p-5 shadow-sm hover:shadow-md hover:border-primary/35 transition-all flex flex-col justify-between gap-5"
          >
            <TactileIcon icon={ClipboardCheck} tone="emerald" size="md" interactive />
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="font-semibold text-base text-foreground">Refleksi CBT</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Kenali pola pikirmu
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </div>
          </button>
        </div>

        {/* Row 1: Quick Mood Check-In + Streak Counter */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <MoodCheckinCard onLogged={() => setRefreshKey((k) => k + 1)} />
          </div>
          <div className="space-y-4">
            <StreakCounter />
            <Card className="hover:shadow-md">
              <CardContent className="p-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-primary shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Papan Komunitas
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Berbagi anonim & saling menguatkan
                    </p>
                  </div>
                </div>
                <Link
                  href="/community"
                  className="text-xs font-semibold text-primary hover:underline shrink-0"
                >
                  Buka
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Row 2: Adaptive Coping Strategy Recommender */}
        <CopingRecommenderCard key={`coping-${refreshKey}`} />

        {/* Row 3: Mood Pattern Insights + CBT Insight Card */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3">
            <MoodPatternInsights key={`patterns-${refreshKey}`} />
          </div>
          <div className="lg:col-span-2">
            <InsightCard insights={insights} />
          </div>
        </div>

        {/* Row 4: Interactive Calming Exercises */}
        <AnxietyGames />

        {/* Row 5: Monthly Progress Report */}
        <ProgressReport />
      </Container>

      <CBTQuiz
        open={isQuizOpen}
        onClose={() => {
          setIsQuizOpen(false);
          loadCBTInsights();
        }}
      />
    </div>
  );
}
