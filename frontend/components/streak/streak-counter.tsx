"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sprout, Trophy, CalendarCheck2, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getStreak, recordCheckIn } from "@/lib/api/features";

interface StreakData {
  currentStreak: number;
  longestStreak: number;
  totalCheckIns: number;
  lastCheckInDate: string | null;
  checkedInToday: boolean;
}

const MILESTONES = [3, 7, 14, 30, 60, 100];

function getMilestoneLabel(streak: number): string | null {
  if (streak >= 100) return "100 hari penuh kesadaran";
  if (streak >= 60) return "Dua bulan merawat diri";
  if (streak >= 30) return "Sebulan penuh konsisten";
  if (streak >= 14) return "Dua minggu bertumbuh";
  if (streak >= 7) return "Satu minggu penuh";
  if (streak >= 3) return "3 hari berturut-turut";
  return null;
}

export function StreakCounter() {
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [showMilestone, setShowMilestone] = useState(false);
  const [milestoneText, setMilestoneText] = useState("");

  const loadStreak = useCallback(async () => {
    try {
      const res = await getStreak();
      setStreakData(res.data);
    } catch {
      /* graceful fallback */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStreak();
  }, [loadStreak]);

  const handleCheckIn = async () => {
    if (checkingIn || streakData?.checkedInToday) return;
    setCheckingIn(true);
    try {
      const res = await recordCheckIn();
      const data = res.data;
      setStreakData((prev) =>
        prev
          ? {
              ...prev,
              currentStreak: data.currentStreak,
              longestStreak: data.longestStreak,
              totalCheckIns: data.totalCheckIns,
              checkedInToday: true,
            }
          : prev
      );
      if (data.milestoneReached) {
        const label = getMilestoneLabel(data.currentStreak);
        if (label) {
          setMilestoneText(label);
          setShowMilestone(true);
          setTimeout(() => setShowMilestone(false), 3200);
        }
      }
    } catch {
      /* ignore */
    } finally {
      setCheckingIn(false);
    }
  };

  if (loading || !streakData) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-muted animate-pulse" />
          <div className="space-y-2 flex-1">
            <div className="h-3.5 bg-muted rounded animate-pulse w-28" />
            <div className="h-2.5 bg-muted/70 rounded animate-pulse w-20" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const { currentStreak, longestStreak, totalCheckIns, checkedInToday } = streakData;
  const milestoneLabel = getMilestoneLabel(currentStreak);
  const nextMilestone = MILESTONES.find((m) => m > currentStreak) ?? null;

  return (
    <Card className="relative overflow-hidden hover:shadow-md">
      <AnimatePresence>
        {showMilestone && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex items-center justify-center bg-card/95 backdrop-blur-sm p-6 text-center"
          >
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center mx-auto text-primary">
                <Sprout className="w-6 h-6" />
              </div>
              <p className="font-semibold text-base text-foreground">{milestoneText}</p>
              <p className="text-xs text-muted-foreground">
                Terima kasih sudah hadir untuk dirimu sendiri.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <CardContent className="p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-primary shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-foreground">
                  {currentStreak}
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  hari berturut
                </span>
              </div>
              <p className="text-xs text-primary font-medium mt-0.5">
                {milestoneLabel
                  ? milestoneLabel
                  : nextMilestone
                  ? `${nextMilestone - currentStreak} hari menuju target ${nextMilestone} hari`
                  : "Langkah kecil setiap hari"}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant={checkedInToday ? "secondary" : "default"}
            onClick={handleCheckIn}
            disabled={checkingIn || checkedInToday}
            className="rounded-full h-8 px-3.5 text-xs shrink-0"
          >
            {checkedInToday ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                Hadir
              </>
            ) : (
              "Check-in"
            )}
          </Button>
        </div>

        {nextMilestone && currentStreak > 0 && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Progres kebiasaan</span>
              <span>
                {currentStreak}/{nextMilestone} hari
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (currentStreak / nextMilestone) * 100)}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="h-full bg-primary rounded-full"
              />
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-border/70 grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Trophy className="w-3.5 h-3.5 text-primary" />
            <span>
              Terpanjang:{" "}
              <strong className="text-foreground">{longestStreak}h</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarCheck2 className="w-3.5 h-3.5 text-primary" />
            <span>
              Total: <strong className="text-foreground">{totalCheckIns}</strong>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
