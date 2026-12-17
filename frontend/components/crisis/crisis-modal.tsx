"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  Wind,
  Eye,
  X,
  ChevronRight,
  Heart,
  Shield,
  LifeBuoy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

// Verified Indonesian crisis hotlines
export const CRISIS_HOTLINES = [
  {
    name: "Into The Light / SEJIWA",
    number: "119 ext 8",
    description: "Hotline krisis & dukungan psikologis 24 jam",
  },
  {
    name: "Yayasan Pulih",
    number: "(021) 788-42580",
    description: "Konseling kesehatan mental & pemulihan trauma",
  },
  {
    name: "LSM Jangan Menyerah",
    number: "021-7884-5555",
    description: "Dukungan emosional rahasia 24/7",
  },
  {
    name: "HALO Kemkes",
    number: "1500-567",
    description: "Layanan informasi Kementerian Kesehatan RI",
  },
];

const GROUNDING_STEPS = [
  {
    count: 5,
    sense: "Lihat",
    instruction: "Sebutkan pelan 5 benda yang bisa kamu lihat di sekitarmu sekarang.",
  },
  {
    count: 4,
    sense: "Sentuh",
    instruction: "Sentuh 4 permukaan berbeda di dekatmu dan rasakan teksturnya.",
  },
  {
    count: 3,
    sense: "Dengar",
    instruction: "Dengarkan 3 suara di ruangan atau di luar yang bisa kamu tangkap.",
  },
  {
    count: 2,
    sense: "Cium",
    instruction: "Kenali 2 aroma lembut di sekitar—udara, minuman, atau ruanganmu.",
  },
  {
    count: 1,
    sense: "Rasa",
    instruction: "Sadari 1 sensasi rasa di mulutmu dan tarik satu napas lega.",
  },
];

type BreathPhase = "inhale" | "hold1" | "exhale" | "hold2" | "idle";
const BREATH_DURATIONS: Record<BreathPhase, number> = {
  inhale: 4,
  hold1: 4,
  exhale: 4,
  hold2: 4,
  idle: 0,
};
const BREATH_LABELS: Record<BreathPhase, string> = {
  inhale: "Hirup pelan",
  hold1: "Tahan lembut",
  exhale: "Hembuskan",
  hold2: "Jeda tenang",
  idle: "Siap",
};
const BREATH_SEQUENCE: BreathPhase[] = ["inhale", "hold1", "exhale", "hold2"];

type Tab = "hotlines" | "breathing" | "grounding";

interface CrisisModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: Tab;
}

function BreathingTab() {
  const [phase, setPhase] = useState<BreathPhase>("idle");
  const [timeLeft, setTimeLeft] = useState(4);
  const [, setPhaseIndex] = useState(0);
  const [cycles, setCycles] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const clearTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const startBreathing = () => {
    setCycles(0);
    setPhaseIndex(0);
    const firstPhase = BREATH_SEQUENCE[0];
    setPhase(firstPhase);
    setTimeLeft(BREATH_DURATIONS[firstPhase]);
  };

  const stopBreathing = () => {
    clearTimer();
    setPhase("idle");
    setTimeLeft(4);
  };

  useEffect(() => {
    if (phase === "idle") return;
    clearTimer();

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearTimer();
          setPhaseIndex((pi) => {
            const nextPi = (pi + 1) % BREATH_SEQUENCE.length;
            if (nextPi === 0) setCycles((c) => c + 1);
            const nextPhase = BREATH_SEQUENCE[nextPi];
            setPhase(nextPhase);
            setTimeLeft(BREATH_DURATIONS[nextPhase]);
            return nextPi;
          });
          return 1;
        }
        return t - 1;
      });
    }, 1000);

    return clearTimer;
  }, [phase]);

  const isActive = phase !== "idle";
  const progress = isActive
    ? ((BREATH_DURATIONS[phase] - timeLeft) / BREATH_DURATIONS[phase]) * 100
    : 0;

  const circleScale =
    phase === "inhale" || phase === "hold1" ? 1.25 : phase === "exhale" || phase === "hold2" ? 0.8 : 1;

  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <p className="text-sm text-muted-foreground text-center max-w-xs leading-relaxed">
        Napas kotak (4-4-4-4) membantu menenangkan sistem saraf secara alami. Ikuti ritme lingkaran ini.
      </p>

      <div className="relative w-40 h-40 flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 160 160">
          <circle
            cx="80"
            cy="80"
            r="72"
            fill="none"
            className="stroke-secondary"
            strokeWidth="4"
          />
          <motion.circle
            cx="80"
            cy="80"
            r="72"
            fill="none"
            className="stroke-primary"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 72}`}
            animate={{ strokeDashoffset: `${2 * Math.PI * 72 * (1 - progress / 100)}` }}
            transition={{ duration: 0.3, ease: "linear" }}
          />
        </svg>

        <motion.div
          animate={isActive ? { scale: circleScale } : { scale: 1 }}
          transition={{ duration: isActive ? BREATH_DURATIONS[phase] * 0.9 : 0.3, ease: "easeInOut" }}
          className="w-24 h-24 rounded-full bg-secondary border border-primary/20 flex items-center justify-center"
        >
          <div className="text-center">
            <p className="text-xs font-medium text-foreground">
              {BREATH_LABELS[phase]}
            </p>
            {isActive && (
              <p className="text-2xl font-semibold text-primary mt-0.5">{timeLeft}</p>
            )}
          </div>
        </motion.div>
      </div>

      {isActive && (
        <p className="text-xs text-muted-foreground">
          Siklus ke-{cycles + 1} · target 4 siklus
        </p>
      )}

      <div>
        {!isActive ? (
          <Button onClick={startBreathing} className="rounded-full px-6">
            <Wind className="w-4 h-4 mr-1.5" />
            Mulai Napas
          </Button>
        ) : (
          <Button variant="outline" onClick={stopBreathing} className="rounded-full px-6">
            <X className="w-4 h-4 mr-1.5" />
            Berhenti
          </Button>
        )}
      </div>
    </div>
  );
}

function GroundingTab() {
  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState<boolean[]>(Array(5).fill(false));
  const [started, setStarted] = useState(false);

  const step = GROUNDING_STEPS[currentStep];
  const allDone = completed.every(Boolean);

  const markDone = () => {
    const next = [...completed];
    next[currentStep] = true;
    setCompleted(next);
    if (currentStep < 4) setCurrentStep(currentStep + 1);
  };

  const reset = () => {
    setCurrentStep(0);
    setCompleted(Array(5).fill(false));
    setStarted(false);
  };

  if (!started) {
    return (
      <div className="flex flex-col items-center gap-5 py-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center">
          <Eye className="w-6 h-6 text-primary" />
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold text-foreground">Teknik Grounding 5-4-3-2-1</h3>
          <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
            Latihan lembut berbasis panca indra untuk membantumu kembali hadir di momen sekarang saat pikiran terasa penuh.
          </p>
        </div>
        <Button onClick={() => setStarted(true)} className="rounded-full px-6">
          Mulai Perlahan
        </Button>
      </div>
    );
  }

  if (allDone) {
    return (
      <div className="flex flex-col items-center gap-5 py-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center">
          <Heart className="w-6 h-6 text-primary" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-semibold text-foreground">Kamu sudah melakukannya dengan baik</h3>
          <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
            Ambil satu napas tenang lagi. Bagaimana rasanya tubuhmu sekarang?
          </p>
        </div>
        <Button variant="outline" onClick={reset} className="rounded-full px-6">
          Ulangi Latihan
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 py-2">
      <div className="flex justify-center gap-2">
        {GROUNDING_STEPS.map((s, i) => (
          <div
            key={s.count}
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
              completed[i]
                ? "bg-secondary text-primary"
                : i === currentStep
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {completed[i] ? "✓" : s.count}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="rounded-2xl p-5 bg-secondary/60 border border-primary/15 space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {step.count} hal untuk di{step.sense.toLowerCase()}
          </p>
          <p className="text-sm text-foreground leading-relaxed">{step.instruction}</p>
        </motion.div>
      </AnimatePresence>

      <Button onClick={markDone} className="w-full rounded-full">
        Sudah, lanjutkan
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

export function CrisisModal({
  open,
  onClose,
  initialTab = "hotlines",
}: CrisisModalProps) {
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md p-0 gap-0 overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
        {/* Calm, non-alarmist header */}
        <div className="bg-[#FFF5F5] dark:bg-[#2A1417] p-6 pb-5 border-b border-border/70">
          <div className="flex items-center gap-3 pr-8">
            <div className="w-10 h-10 rounded-2xl bg-[#C1121F]/10 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-[#9F1239] dark:text-rose-300" />
            </div>
            <div>
              <DialogTitle className="font-semibold text-base text-foreground">
                Ruang Dukungan Segera
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Kamu tidak sendirian. Bantuan manusia yang hangat selalu tersedia.
              </p>
            </div>
          </div>
        </div>

        {/* Calm pill tab switcher */}
        <div className="flex gap-1 p-2 bg-background border-b border-border/70">
          {(
            [
              { key: "hotlines", label: "Hotline", icon: Phone },
              { key: "breathing", label: "Napas Kotak", icon: Wind },
              { key: "grounding", label: "Grounding", icon: Eye },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-medium transition-all ${
                tab === key
                  ? "bg-card text-primary shadow-sm border border-border/70"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 max-h-[420px] overflow-y-auto">
          <AnimatePresence mode="wait">
            {tab === "hotlines" && (
              <motion.div
                key="hotlines"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-3"
              >
                <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/40 rounded-2xl p-3.5 leading-relaxed">
                  <LifeBuoy className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                  <span>
                    Jika kamu berada dalam bahaya fisik langsung, segera hubungi{" "}
                    <strong>112</strong> (Darurat Nasional) atau orang terdekatmu.
                  </span>
                </div>
                {CRISIS_HOTLINES.map((h) => (
                  <a
                    key={h.number}
                    href={`tel:${h.number.replace(/[^0-9]/g, "")}`}
                    className="flex items-center justify-between p-4 rounded-2xl border border-border bg-card hover:border-primary/35 hover:shadow-sm transition-all group"
                  >
                    <div className="space-y-0.5 pr-3">
                      <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">
                        {h.name}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {h.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-primary bg-secondary px-2.5 py-1 rounded-full">
                        {h.number}
                      </span>
                      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </a>
                ))}
              </motion.div>
            )}

            {tab === "breathing" && (
              <motion.div
                key="breathing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <BreathingTab />
              </motion.div>
            )}

            {tab === "grounding" && (
              <motion.div
                key="grounding"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <GroundingTab />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Persistent, calm floating support pill (non-alarming warm muted terracotta)
export function SOSButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <motion.button
        onClick={() => setOpen(true)}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        className="fixed bottom-20 md:bottom-6 right-5 z-40 inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#9F1239] hover:bg-[#881337] text-white shadow-md hover:shadow-lg transition-all text-xs font-medium"
        aria-label="Dukungan Krisis"
        title="Butuh bantuan segera?"
      >
        <Shield className="w-4 h-4" />
        <span className="hidden sm:inline">Butuh Bantuan?</span>
      </motion.button>

      <CrisisModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
