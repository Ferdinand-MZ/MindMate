"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Smile } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { logQuickMood, type EmotionClassification } from "@/lib/api/features";

const MOOD_STOPS = [
  { score: 20, label: "Berat" },
  { score: 40, label: "Lelah" },
  { score: 60, label: "Biasa" },
  { score: 80, label: "Tenang" },
  { score: 95, label: "Hangat" },
];

export function MoodCheckinCard({ onLogged }: { onLogged?: () => void }) {
  const [score, setScore] = useState(68);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedEmotion, setSavedEmotion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentStop =
    MOOD_STOPS.reduce((prev, curr) =>
      Math.abs(curr.score - score) < Math.abs(prev.score - score) ? curr : prev
    );

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await logQuickMood(score, note.trim() || undefined);
      const emo = res?.ml?.emotion as EmotionClassification | undefined;
      setSavedEmotion(emo?.dominantEmotionId || currentStop.label);
      setNote("");
      onLogged?.();
    } catch {
      setError("Belum berhasil tersimpan. Coba sebentar lagi ya.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="hover:shadow-md">
      <CardContent className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full w-fit mb-2">
              Check-in Singkat
            </p>
            <h3 className="font-semibold text-base sm:text-lg text-foreground">
              Bagaimana perasaanmu hari ini?
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Catatan kecilmu membantu MindMate mengenali ritme emosimu dengan lebih lembut.
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-2xl font-bold text-primary">{score}</span>
            <p className="text-xs text-muted-foreground">{currentStop.label}</p>
          </div>
        </div>

        {/* Mood slider */}
        <div className="space-y-3">
          <div className="flex justify-between gap-1">
            {MOOD_STOPS.map((stop) => {
              const active = stop.label === currentStop.label;
              return (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => setScore(stop.score)}
                  className={`flex-1 py-1.5 px-2 rounded-full text-xs font-medium transition-all ${
                    active
                      ? "bg-secondary text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted/60"
                  }`}
                >
                  {stop.label}
                </button>
              );
            })}
          </div>
          <Slider
            value={[score]}
            onValueChange={(v) => setScore(v[0])}
            min={5}
            max={100}
            step={1}
          />
        </div>

        {/* Optional short note for ML trigger & emotion extraction */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ceritakan singkat penyebabnya (opsional, misal: selesai presentasi / kurang tidur)..."
            className="rounded-full bg-background border-border/90 h-10 px-4 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSave();
              }
            }}
          />
          <Button
            onClick={handleSave}
            disabled={saving}
            className="rounded-full h-10 px-5 shrink-0"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <Smile className="w-4 h-4 mr-1.5" />
            )}
            Catat Mood
          </Button>
        </div>

        {savedEmotion && (
          <div className="flex items-center gap-2 text-xs text-primary bg-secondary/70 border border-primary/15 rounded-xl px-3.5 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Tersimpan! Nuansa terdeteksi: <strong>{savedEmotion}</strong>. Pola wawasanmu akan otomatis diperbarui.
            </span>
          </div>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
