"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CheckCircle2,
  PenLine,
  X,
  Hash,
  Leaf,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { useSession } from "@/lib/contexts/session-context";
import {
  getDailyPrompt,
  saveJournalEntry,
  getJournalHistory,
  analyzeJournalEntry,
  type EmotionClassification,
  type CrisisAssessment,
} from "@/lib/api/features";
import { SafetySupportCard } from "@/components/safety/safety-support-card";
import { TactileIcon } from "@/components/ui/tactile-icon";

interface JournalEntry {
  id: string;
  prompt: string;
  content: string;
  createdAt: string;
  themes?: string[];
  aiAnalysis?: {
    mood: string;
    moodEmoji: string;
    themes: string[];
    insight: string;
    affirmation: string;
    mlEmotion?: EmotionClassification;
    mlCrisis?: CrisisAssessment;
  };
}

interface TodayJournal {
  prompt: string;
  journalId: string;
  hasEntry: boolean;
  isExisting: boolean;
}

const EMOTION_ID_MAP: Record<string, string> = {
  joy: "Bahagia",
  calm: "Tenang",
  sadness: "Sedih",
  anxiety: "Cemas",
  anger: "Marah",
  exhaustion: "Lelah",
  neutral: "Netral",
};

function MiniCalendar({
  entries,
  selectedDate,
  onSelectDate,
}: {
  entries: JournalEntry[];
  selectedDate: Date;
  onSelectDate: (d: Date) => void;
}) {
  const [viewMonth, setViewMonth] = useState(new Date(selectedDate));

  const entryDates = new Set(
    entries.map((e) => {
      const d = new Date(e.createdAt);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    })
  );

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
  ];

  const isToday = (day: number) => {
    const now = new Date();
    return (
      now.getFullYear() === year &&
      now.getMonth() === month &&
      now.getDate() === day
    );
  };

  const isSelected = (day: number) =>
    selectedDate.getFullYear() === year &&
    selectedDate.getMonth() === month &&
    selectedDate.getDate() === day;

  const hasEntry = (day: number) => entryDates.has(`${year}-${month}-${day}`);

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => setViewMonth(new Date(year, month - 1, 1))}
          className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold text-foreground">
          {monthNames[month]} {year}
        </span>
        <button
          type="button"
          onClick={() => setViewMonth(new Date(year, month + 1, 1))}
          className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((d) => (
          <div
            key={d}
            className="text-center text-[10px] text-muted-foreground font-medium py-1"
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {days.map((day, i) => {
          if (!day) return <div key={`empty-${i}`} />;
          const active = hasEntry(day);
          const selected = isSelected(day);
          const today = isToday(day);
          return (
            <button
              key={day}
              type="button"
              onClick={() => active && onSelectDate(new Date(year, month, day))}
              disabled={!active}
              className={`relative h-8 w-8 mx-auto rounded-full text-xs font-medium transition-all ${
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : active
                  ? "hover:bg-secondary text-foreground cursor-pointer"
                  : "text-muted-foreground/40 cursor-default"
              } ${today && !selected ? "ring-1 ring-primary/40" : ""}`}
            >
              {day}
              {active && !selected && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EmotionDistributionCard({ emotion }: { emotion: EmotionClassification }) {
  const top3 = Object.entries(emotion.probabilities)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <div className="rounded-2xl bg-background border border-border/80 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <BarChart3 className="w-3.5 h-3.5 text-primary" />
          Spektrum Emosi (ML)
        </span>
        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-primary">
          Sentimen:{" "}
          {emotion.sentimentLabel === "positive"
            ? "Positif"
            : emotion.sentimentLabel === "negative"
            ? "Berat"
            : "Netral"}{" "}
          ({emotion.sentimentPolarity > 0 ? "+" : ""}
          {emotion.sentimentPolarity.toFixed(2)})
        </span>
      </div>
      <div className="space-y-2">
        {top3.map(([key, prob]) => {
          const pct = Math.round(prob * 100);
          return (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-foreground/85 font-medium">
                  {EMOTION_ID_MAP[key] || key}
                </span>
                <span className="text-muted-foreground">{pct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2D6A4F] dark:bg-[#74C69D]"
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AIAnalysisPanel({
  journalId,
  existingAnalysis,
  onAnalysisDone,
}: {
  journalId: string;
  existingAnalysis?: JournalEntry["aiAnalysis"];
  onAnalysisDone: (analysis: NonNullable<JournalEntry["aiAnalysis"]>) => void;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(
    existingAnalysis ? "done" : "idle"
  );
  const [analysis, setAnalysis] = useState(existingAnalysis);

  useEffect(() => {
    setAnalysis(existingAnalysis);
    setState(existingAnalysis ? "done" : "idle");
  }, [journalId, existingAnalysis]);

  const handleAnalyze = async () => {
    setState("loading");
    try {
      const res = await analyzeJournalEntry(journalId);
      if (res.success) {
        setAnalysis(res.analysis);
        onAnalysisDone(res.analysis);
        setState("done");
      } else {
        setState("error");
      }
    } catch {
      setState("error");
    }
  };

  if (state === "idle") {
    return (
      <div className="mt-6 rounded-2xl border border-primary/15 bg-[#E9F5EC]/60 dark:bg-[#172B22] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Ingin melihat refleksi dari tulisanmu?
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            MindMate akan memetakan emosi dominan dan memberikan cerminan hangat—tanpa menghakimi.
          </p>
        </div>
        <Button
          size="sm"
          onClick={handleAnalyze}
          className="rounded-full shrink-0"
        >
          <Leaf className="w-3.5 h-3.5 mr-1.5" />
          Baca Refleksi
        </Button>
      </div>
    );
  }

  if (state === "loading") {
    return (
      <div className="mt-6 rounded-2xl border border-border bg-background p-5 flex items-center gap-3">
        <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
        <p className="text-sm text-muted-foreground">
          Membaca jurnalmu dengan penuh perhatian...
        </p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="mt-6 rounded-2xl border border-border bg-background p-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Belum berhasil membaca refleksi saat ini.
        </p>
        <Button size="sm" variant="outline" onClick={handleAnalyze} className="rounded-full">
          Coba Lagi
        </Button>
      </div>
    );
  }

  if (!analysis) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 space-y-4"
    >
      {analysis.mlCrisis?.shouldShowSafetyCard && (
        <SafetySupportCard assessment={analysis.mlCrisis} />
      )}

      <div className="rounded-2xl border border-primary/20 bg-card overflow-hidden shadow-sm">
        <div className="bg-[#E9F5EC]/70 dark:bg-[#172B22] border-b border-primary/15 px-5 py-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
            <Leaf className="w-3.5 h-3.5" />
            Cerminan dari MindMate
          </span>
          <span className="text-xs font-medium text-foreground capitalize">
            {analysis.moodEmoji} {analysis.mood}
          </span>
        </div>

        <div className="p-5 space-y-4">
          {analysis.themes?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {analysis.themes.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-secondary text-primary font-medium"
                >
                  <Hash className="w-2.5 h-2.5" />
                  {t}
                </span>
              ))}
            </div>
          )}

          <p className="text-sm leading-relaxed text-foreground/90">
            {analysis.insight}
          </p>

          <div className="rounded-xl bg-[#E9F5EC]/60 dark:bg-[#172B22] p-4 border border-primary/15">
            <p className="text-sm font-medium text-primary italic">
              &ldquo;{analysis.affirmation}&rdquo;
            </p>
          </div>

          {analysis.mlEmotion && (
            <EmotionDistributionCard emotion={analysis.mlEmotion} />
          )}
        </div>
      </div>
    </motion.div>
  );
}

function EntryReader({
  entry,
  onUpdate,
}: {
  entry: JournalEntry;
  onUpdate: (updated: JournalEntry) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(entry.content);
    setEditing(false);
  }, [entry.id, entry.content]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveJournalEntry(entry.id, draft);
      onUpdate({ ...entry, content: draft });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const dateStr = new Date(entry.createdAt).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col h-full">
      <div className="mb-6 space-y-2.5">
        <p className="text-xs font-medium text-muted-foreground capitalize">
          {dateStr}
        </p>
        <div className="bg-[#E9F5EC]/60 dark:bg-[#172B22] border border-primary/15 rounded-2xl p-4">
          <p className="text-sm text-foreground leading-relaxed italic">
            &ldquo;{entry.prompt}&rdquo;
          </p>
        </div>
      </div>

      {editing ? (
        <div className="flex flex-col gap-3 flex-1">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 min-h-[200px] resize-none rounded-2xl text-sm leading-relaxed"
            autoFocus
          />
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">
              {draft.length} karakter
            </span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  setDraft(entry.content);
                  setEditing(false);
                }}
              >
                <X className="w-3.5 h-3.5 mr-1" /> Batal
              </Button>
              <Button
                size="sm"
                className="rounded-full"
                onClick={handleSave}
                disabled={!draft.trim() || saving}
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                )}
                Simpan
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1">
          <div className="flex justify-between items-center mb-2">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
              Catatanmu
            </p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
            >
              <PenLine className="w-3 h-3" /> Edit
            </button>
          </div>
          <p className="text-sm sm:text-base leading-relaxed text-foreground/90 whitespace-pre-wrap">
            {entry.content}
          </p>
        </div>
      )}

      {!editing && entry.content && (
        <AIAnalysisPanel
          journalId={entry.id}
          existingAnalysis={entry.aiAnalysis}
          onAnalysisDone={(analysis) => onUpdate({ ...entry, aiAnalysis: analysis })}
        />
      )}
    </div>
  );
}

function TodayWriter({
  today,
  onSaved,
}: {
  today: TodayJournal;
  onSaved: (entry: JournalEntry, ml?: { emotion?: EmotionClassification; crisis?: CrisisAssessment }) => void;
}) {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(today.hasEntry);
  const [liveCrisis, setLiveCrisis] = useState<CrisisAssessment | null>(null);
  const [liveEmotion, setLiveEmotion] = useState<EmotionClassification | null>(null);

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      const res = await saveJournalEntry(today.journalId, content);
      if (res.success) {
        setSaved(true);
        if (res.ml?.crisis) setLiveCrisis(res.ml.crisis);
        if (res.ml?.emotion) setLiveEmotion(res.ml.emotion);
        onSaved(res.data, res.ml);
      }
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <div className="space-y-6 py-8">
        {liveCrisis?.shouldShowSafetyCard && (
          <SafetySupportCard assessment={liveCrisis} />
        )}
        <div className="flex flex-col items-center justify-center gap-4 text-center py-6">
          <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center text-primary">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-lg text-foreground">
              Jurnal hari ini sudah tersimpan
            </p>
            <p className="text-sm text-muted-foreground max-w-sm">
              Terima kasih sudah meluangkan waktu untuk dirimu. Kamu bisa membuka entri hari ini di daftar samping untuk melihat refleksi MindMate.
            </p>
          </div>
        </div>
        {liveEmotion && <EmotionDistributionCard emotion={liveEmotion} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="mb-6 space-y-2.5">
        <p className="text-xs font-medium text-muted-foreground capitalize">
          {new Date().toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
        <div className="bg-[#E9F5EC]/60 dark:bg-[#172B22] border border-primary/15 rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            Panduan Refleksi Hari Ini
          </p>
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            &ldquo;{today.prompt}&rdquo;
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-4">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Tidak ada tulisan yang salah atau benar. Tulis saja apa yang sedang memenuhi pikiranmu..."
          className="flex-1 min-h-[240px] resize-none rounded-2xl text-sm sm:text-base leading-relaxed p-4 bg-background/60"
          autoFocus
        />
        <div className="flex justify-between items-center">
          <span className="text-xs text-muted-foreground">
            {content.length} karakter
          </span>
          <Button
            onClick={handleSave}
            disabled={!content.trim() || saving}
            className="rounded-full px-6"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
            )}
            Simpan Jurnal
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function JournalPage() {
  const { isAuthenticated, loading: authLoading } = useSession();
  const router = useRouter();

  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [today, setToday] = useState<TodayJournal | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);
  const [viewingToday, setViewingToday] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/journal");
    }
  }, [isAuthenticated, authLoading, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [historyRes, todayRes] = await Promise.all([
        getJournalHistory({ limit: 50 }),
        getDailyPrompt(),
      ]);
      setEntries(historyRes.data ?? []);
      setToday(todayRes);
      setViewingToday(true);
      setSelectedEntry(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) loadData();
  }, [isAuthenticated, loadData]);

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const found = entries.find((e) => key(new Date(e.createdAt)) === key(date));
    if (found) {
      setSelectedEntry(found);
      setViewingToday(false);
    }
  };

  const handleEntryUpdate = (updated: JournalEntry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    setSelectedEntry(updated);
  };

  const handleTodaySaved = (entry: JournalEntry) => {
    setEntries((prev) => {
      const exists = prev.find((e) => e.id === entry.id);
      return exists
        ? prev.map((e) => (e.id === entry.id ? entry : e))
        : [entry, ...prev];
    });
    setToday((prev) => (prev ? { ...prev, hasEntry: true } : prev));
  };

  if (authLoading || !isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <Container className="max-w-6xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full">
              <BookOpen className="w-3.5 h-3.5" />
              Jurnal Terpandu
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Catatan Harianmu
            </h1>
            <p className="text-sm text-muted-foreground">
              Ruang pribadi untuk menuangkan pikiran dan melihat spektrum emosimu dengan tenang.
            </p>
          </div>
          <Button
            variant={viewingToday ? "default" : "outline"}
            onClick={() => {
              setViewingToday(true);
              setSelectedEntry(null);
              setSelectedDate(new Date());
            }}
            className="rounded-full w-fit"
          >
            <PenLine className="w-4 h-4 mr-1.5" />
            Tulis Hari Ini
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar */}
          <aside className="lg:col-span-4 space-y-5">
            <Card className="p-5">
              <MiniCalendar
                entries={entries}
                selectedDate={selectedDate}
                onSelectDate={handleSelectDate}
              />
            </Card>

            {entries.length > 0 && (
              <Card className="overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border/70">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Entri Sebelumnya ({entries.length})
                  </p>
                </div>
                <div className="divide-y divide-border/60 max-h-72 overflow-y-auto">
                  {entries.slice(0, 12).map((entry) => {
                    const d = new Date(entry.createdAt);
                    const isSelected = selectedEntry?.id === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedEntry(entry);
                          setViewingToday(false);
                          setSelectedDate(d);
                        }}
                        className={`w-full text-left px-5 py-3.5 transition-colors ${
                          isSelected ? "bg-secondary/70" : "hover:bg-background"
                        }`}
                      >
                        <p className="text-xs font-semibold text-foreground mb-0.5">
                          {d.toLocaleDateString("id-ID", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {entry.aiAnalysis
                            ? `${entry.aiAnalysis.moodEmoji} ${entry.aiAnalysis.mood}`
                            : entry.content}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}
          </aside>

          {/* Main Reader / Writer Card */}
          <div className="lg:col-span-8">
            <Card className="min-h-[520px] p-6 sm:p-8">
              {loading ? (
                <div className="space-y-4">
                  <div className="h-20 rounded-2xl bg-muted/60 animate-pulse" />
                  <div className="h-56 rounded-2xl bg-muted/60 animate-pulse" />
                </div>
              ) : viewingToday && today ? (
                <TodayWriter today={today} onSaved={handleTodaySaved} />
              ) : selectedEntry ? (
                <EntryReader entry={selectedEntry} onUpdate={handleEntryUpdate} />
              ) : (
                <div className="flex flex-col items-center justify-center h-80 text-center gap-4">
                  <TactileIcon icon={BookOpen} tone="amber" size="lg" />
                  <p className="font-semibold text-base text-foreground">
                    Pilih tanggal bertanda titik hijau di kalender
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Atau klik &ldquo;Tulis Hari Ini&rdquo; untuk memulai catatan baru.
                  </p>
                </div>
              )}
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}
