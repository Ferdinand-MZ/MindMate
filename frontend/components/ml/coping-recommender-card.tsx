"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Wind,
  Eye,
  BookOpen,
  Trees,
  Waves,
  Flower2,
  ThumbsUp,
  ThumbsDown,
  Clock,
  Check,
  Compass,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getCopingRecommendations,
  submitCopingFeedback,
  type CopingRecommendation,
  type EmotionLabel,
} from "@/lib/api/features";
import { BreathingGame } from "@/components/games/breathing-game";
import { ZenGarden } from "@/components/games/zen-garden";
import { ForestGame } from "@/components/games/forest-game";
import { OceanWaves } from "@/components/games/ocean-waves";
import { CrisisModal } from "@/components/crisis/crisis-modal";

const EMOTION_PILLS: { id: EmotionLabel | "auto"; label: string }[] = [
  { id: "auto", label: "Otomatis" },
  { id: "anxiety", label: "Cemas" },
  { id: "exhaustion", label: "Lelah" },
  { id: "sadness", label: "Sedih" },
  { id: "anger", label: "Kesal" },
  { id: "calm", label: "Tenang" },
];

function toolIcon(category: CopingRecommendation["exercise"]["category"]) {
  switch (category) {
    case "breathing":
      return Wind;
    case "grounding":
      return Eye;
    case "journaling":
    case "cbt":
      return BookOpen;
    case "mindfulness":
      return Trees;
    default:
      return Compass;
  }
}

export function CopingRecommenderCard() {
  const router = useRouter();
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionLabel | "auto">("auto");
  const [items, setItems] = useState<CopingRecommendation[]>([]);
  const [contextEmotion, setContextEmotion] = useState<string>("neutral");
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [ratedIds, setRatedIds] = useState<Record<string, "helpful" | "skip">>({});
  const [activeTool, setActiveTool] = useState<
    "breathing" | "garden" | "forest" | "waves" | null
  >(null);
  const [showGrounding, setShowGrounding] = useState(false);

  const loadRecommendations = useCallback(async (emotionFilter: EmotionLabel | "auto") => {
    setLoading(true);
    try {
      const res = await getCopingRecommendations({
        emotion: emotionFilter === "auto" ? undefined : emotionFilter,
        topK: 3,
      });
      setItems(res.data.recommendations || []);
      setContextEmotion(res.data.context.dominantEmotion);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations(selectedEmotion);
  }, [selectedEmotion, loadRecommendations]);

  const handleLaunchTool = (rec: CopingRecommendation) => {
    const tool = rec.exercise.interactiveTool;
    if (tool === "journal") {
      router.push("/journal");
      return;
    }
    if (tool === "grounding") {
      setShowGrounding(true);
      return;
    }
    if (tool === "breathing" || tool === "garden" || tool === "forest" || tool === "waves") {
      setActiveTool(tool);
      return;
    }
    setExpandedId((prev) => (prev === rec.exercise.id ? null : rec.exercise.id));
  };

  const handleFeedback = async (exerciseId: string, helpful: boolean) => {
    setRatedIds((prev) => ({ ...prev, [exerciseId]: helpful ? "helpful" : "skip" }));
    try {
      await submitCopingFeedback({
        exerciseId,
        emotionContext: contextEmotion,
        helpful,
        moodBefore: 48,
        moodAfter: helpful ? 62 : 48,
      });
    } catch {
      // Keep UI calm on transient failure
    }
  };

  return (
    <>
      <Card className="hover:shadow-md">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full w-fit">
                <Compass className="w-3.5 h-3.5" />
                Rekomendasi Adaptif
              </div>
              <CardTitle className="text-lg">
                Latihan yang Cocok Untukmu Saat Ini
              </CardTitle>
              <CardDescription>
                Disesuaikan dengan emosi terdeteksi, waktu hari ini, dan latihan yang terbukti membantumu.
              </CardDescription>
            </div>
          </div>

          {/* Emotion Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pt-2">
            {EMOTION_PILLS.map((pill) => {
              const active = selectedEmotion === pill.id;
              return (
                <button
                  key={pill.id}
                  onClick={() => setSelectedEmotion(pill.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all border ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-background text-muted-foreground border-border hover:border-primary/30 hover:text-foreground"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-2xl bg-muted/60 animate-pulse"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl bg-background border border-border p-6 text-center text-sm text-muted-foreground">
              Belum bisa memuat rekomendasi. Coba pilih perasaanmu di atas atau muat ulang sebentar lagi.
            </div>
          ) : (
            items.map((rec) => {
              const Icon = toolIcon(rec.exercise.category);
              const isExpanded = expandedId === rec.exercise.id;
              const rated = ratedIds[rec.exercise.id];

              return (
                <div
                  key={rec.exercise.id}
                  className="rounded-2xl border border-border/80 bg-background/60 p-4 sm:p-5 transition-all hover:bg-card hover:border-primary/25 hover:shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0 text-primary">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-sm sm:text-base text-foreground">
                            {rec.exercise.title}
                          </h4>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-primary">
                            {rec.matchScore}% cocok
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            {rec.exercise.durationMinutes} mnt
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {rec.exercise.summary}
                        </p>
                        <p className="text-xs text-primary/90 font-medium pt-0.5">
                          {rec.reason}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Expandable steps */}
                  {isExpanded && (
                    <ol className="space-y-1.5 pl-4 text-xs sm:text-sm text-foreground/85 list-decimal bg-card rounded-xl p-3.5 border border-border/60">
                      {rec.exercise.steps.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Actions & Reinforcement Feedback */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleLaunchTool(rec)}
                        className="rounded-full h-8 px-4 text-xs"
                      >
                        Mulai Latihan
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : rec.exercise.id)
                        }
                        className="rounded-full h-8 px-3 text-xs text-muted-foreground"
                      >
                        {isExpanded ? (
                          <>
                            Tutup panduan <ChevronUp className="w-3.5 h-3.5 ml-1" />
                          </>
                        ) : (
                          <>
                            Lihat langkah <ChevronDown className="w-3.5 h-3.5 ml-1" />
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {rated ? (
                        <span className="inline-flex items-center gap-1 text-xs text-primary font-medium px-2.5 py-1 rounded-full bg-secondary">
                          <Check className="w-3.5 h-3.5" />
                          Tersimpan di preferensimu
                        </span>
                      ) : (
                        <>
                          <span className="text-[11px] text-muted-foreground mr-1 hidden sm:inline">
                            Membantu?
                          </span>
                          <button
                            onClick={() => handleFeedback(rec.exercise.id, true)}
                            className="p-1.5 rounded-full border border-border bg-card hover:bg-secondary hover:text-primary hover:border-primary/30 text-muted-foreground transition-colors"
                            title="Latihan ini membantuku"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleFeedback(rec.exercise.id, false)}
                            className="p-1.5 rounded-full border border-border bg-card hover:bg-muted text-muted-foreground transition-colors"
                            title="Kurang cocok untukku"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Interactive Tool Dialog */}
      <Dialog
        open={activeTool !== null}
        onOpenChange={(open) => !open && setActiveTool(null)}
      >
        <DialogContent className="sm:max-w-[600px] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {activeTool === "breathing" && <Wind className="w-5 h-5 text-primary" />}
              {activeTool === "garden" && <Flower2 className="w-5 h-5 text-primary" />}
              {activeTool === "forest" && <Trees className="w-5 h-5 text-primary" />}
              {activeTool === "waves" && <Waves className="w-5 h-5 text-primary" />}
              {activeTool === "breathing"
                ? "Latihan Pernapasan"
                : activeTool === "garden"
                ? "Taman Zen"
                : activeTool === "forest"
                ? "Hutan Meditasi"
                : "Relaksasi Ombak Laut"}
            </DialogTitle>
          </DialogHeader>
          {activeTool === "breathing" && <BreathingGame />}
          {activeTool === "garden" && <ZenGarden />}
          {activeTool === "forest" && <ForestGame />}
          {activeTool === "waves" && <OceanWaves />}
        </DialogContent>
      </Dialog>

      <CrisisModal
        open={showGrounding}
        initialTab="grounding"
        onClose={() => setShowGrounding(false)}
      />
    </>
  );
}
