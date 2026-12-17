// Adaptive CBT & Coping Strategy Recommender
// Uses weighted multi-dimensional cosine similarity over:
//   1. 7D Emotion Probability Vector (joy, calm, sadness, anxiety, anger, exhaustion, neutral)
//   2. Time-of-Day Affinity Vector (morning, afternoon, evening, late_night)
//   3. Emotional Intensity Fit
//   4. Personalized User Feedback Reinforcement (historical helpfulness rate + mood score lift)

import { EMOTION_LABELS, EmotionLabel } from "./emotionClassifier";
import { denseCosineSimilarity } from "./textUtils";

export type TimeBucket = "morning" | "afternoon" | "evening" | "late_night";

export interface CopingExercise {
  id: string;
  title: string;
  category: "breathing" | "grounding" | "cbt" | "journaling" | "mindfulness" | "movement";
  durationMinutes: number;
  summary: string;
  steps: string[];
  /** Interactive widget key if launchable directly in the UI */
  interactiveTool?: "breathing" | "grounding" | "garden" | "forest" | "waves" | "journal";
  /** Target 7D emotion vector [joy, calm, sadness, anxiety, anger, exhaustion, neutral] */
  emotionVector: [number, number, number, number, number, number, number];
  /** Target time-of-day affinity [morning, afternoon, evening, late_night] */
  timeVector: [number, number, number, number];
  /** Ideal emotional intensity [0, 1] */
  idealIntensity: number;
}

export interface UserExerciseFeedbackSummary {
  exerciseId: string;
  totalRatings: number;
  helpfulRate: number; // 0..1
  avgMoodDelta: number | null; // e.g., +12 points
}

export interface RankedCopingRecommendation {
  exercise: Omit<CopingExercise, "emotionVector" | "timeVector" | "idealIntensity">;
  matchScore: number; // 0 - 100
  reason: string;
  personalLiftLabel: string | null;
  components: {
    emotionMatch: number;
    timeMatch: number;
    personalBoost: number;
  };
}

export const COPING_CATALOG: CopingExercise[] = [
  {
    id: "box-breathing",
    title: "Napas Kotak 4-4-4-4",
    category: "breathing",
    durationMinutes: 3,
    summary: "Ritme napas terstruktur untuk menurunkan detak jantung dan meredakan cemas dalam hitungan menit.",
    steps: [
      "Tarik napas perlahan melalui hidung selama 4 hitungan.",
      "Tahan napas dengan lembut selama 4 hitungan.",
      "Hembuskan perlahan lewat mulut selama 4 hitungan.",
      "Istirahat 4 hitungan sebelum mengulang 4 siklus.",
    ],
    interactiveTool: "breathing",
    //             joy   calm  sad   anx   ang   exh   neu
    emotionVector: [0.1, 0.3, 0.25, 0.98, 0.78, 0.45, 0.3],
    //             morn  aft   eve   night
    timeVector:    [0.7, 0.85, 0.9,  0.95],
    idealIntensity: 0.75,
  },
  {
    id: "grounding-54321",
    title: "Grounding 5-4-3-2-1",
    category: "grounding",
    durationMinutes: 4,
    summary: "Bawa pikiran kembali ke momen sekarang lewat lima panca indra saat overthinking atau panik melanda.",
    steps: [
      "Sebutkan 5 benda yang kamu lihat di sekitarmu.",
      "Rasakan 4 tekstur yang bisa kamu sentuh sekarang.",
      "Dengarkan 3 suara lembut di ruangan atau luar.",
      "Kenali 2 aroma di sekitar dan 1 sensasi rasa di mulutmu.",
    ],
    interactiveTool: "grounding",
    emotionVector: [0.05, 0.2, 0.55, 0.96, 0.65, 0.35, 0.2],
    timeVector:    [0.75, 0.9, 0.85, 0.95],
    idealIntensity: 0.85,
  },
  {
    id: "cbt-thought-reframe",
    title: "Reframing Pikiran (CBT 3 Langkah)",
    category: "cbt",
    durationMinutes: 6,
    summary: "Uji pikiran otomatis yang memberatkan dan ganti dengan sudut pandang yang lebih realistis dan ramah.",
    steps: [
      "Tuliskan satu pikiran yang paling mengganggumu saat ini.",
      "Tanyakan: Apa bukti nyata yang mendukung dan menentang pikiran ini?",
      "Susun satu kalimat alternatif yang lebih seimbang—seperti menasihati sahabatmu.",
    ],
    interactiveTool: "journal",
    emotionVector: [0.15, 0.3, 0.85, 0.88, 0.72, 0.45, 0.35],
    timeVector:    [0.85, 0.9, 0.85, 0.55],
    idealIntensity: 0.65,
  },
  {
    id: "ocean-wave-pacing",
    title: "Relaksasi Ombak Laut",
    category: "mindfulness",
    durationMinutes: 8,
    summary: "Sinkronkan napas dengan suara ombak lembut untuk melepaskan ketegangan fisik dan lelah mental.",
    steps: [
      "Duduk atau berbaring dengan posisi bahu rileks.",
      "Dengarkan irama ombak dan biarkan pikiran lewat seperti awan.",
      "Lepaskan ketegangan di rahang dan bahu di setiap hembusan napas.",
    ],
    interactiveTool: "waves",
    emotionVector: [0.25, 0.65, 0.6, 0.72, 0.45, 0.95, 0.55],
    timeVector:    [0.45, 0.6, 0.9, 0.98],
    idealIntensity: 0.6,
  },
  {
    id: "micro-rest-body-scan",
    title: "Pemindaian Tubuh & Jeda Energi",
    category: "mindfulness",
    durationMinutes: 5,
    summary: "Lepaskan kelelahan tubuh akibat belajar atau bekerja tanpa rasa bersalah lewat relaksasi otot bertahap.",
    steps: [
      "Tutup mata sejenak dan perhatikan area yang terasa tegang (leher, bahu, dahi).",
      "Kencangkan bahu selama 3 detik, lalu jatuhkan sepenuhnya sambil menghembuskan napas.",
      "Ulangi untuk tangan dan kaki, lalu beri izin dirimu istirahat 5 menit tanpa layar.",
    ],
    interactiveTool: "forest",
    emotionVector: [0.15, 0.5, 0.65, 0.55, 0.4, 0.98, 0.45],
    timeVector:    [0.55, 0.8, 0.92, 0.95],
    idealIntensity: 0.7,
  },
  {
    id: "self-compassion-note",
    title: "Surat Welas Asih untuk Diri Sendiri",
    category: "journaling",
    durationMinutes: 5,
    summary: "Latihan jurnal lembut untuk memvalidasi rasa sedih atau kecewa tanpa menghakimi diri sendiri.",
    steps: [
      "Akui apa yang terasa berat hari ini dalam 2 kalimat jujur.",
      "Ingatkan dirimu bahwa perasaan ini manusiawi dan akan berlalu.",
      "Tulis satu kalimat hangat yang akan kamu ucapkan ke teman baik di posisi yang sama.",
    ],
    interactiveTool: "journal",
    emotionVector: [0.15, 0.35, 0.96, 0.55, 0.45, 0.75, 0.3],
    timeVector:    [0.65, 0.75, 0.92, 0.88],
    idealIntensity: 0.7,
  },
  {
    id: "zen-garden-focus",
    title: "Taman Zen Interaktif",
    category: "mindfulness",
    durationMinutes: 7,
    summary: "Alihkan kelebihan pikiran dengan menata ruang visual yang tenang dan ritmis.",
    steps: [
      "Buka kanvas Taman Zen dan pilih elemen batu atau tanaman.",
      "Fokus pada gerakan tangan yang lambat dan penuh kesadaran.",
      "Amati bagaimana pikiran ikut melambat seiring ritme gerakanmu.",
    ],
    interactiveTool: "garden",
    emotionVector: [0.45, 0.82, 0.45, 0.78, 0.7, 0.65, 0.75],
    timeVector:    [0.75, 0.85, 0.85, 0.7],
    idealIntensity: 0.5,
  },
  {
    id: "gratitude-anchor",
    title: "Jangkar Syukur 3 Hal Kecil",
    category: "journaling",
    durationMinutes: 4,
    summary: "Perkuat emosi positif dan ketahanan mental dengan mencatat tiga detail kecil yang kamu hargai hari ini.",
    steps: [
      "Catat 1 hal kecil yang membuatmu tersenyum atau lega hari ini.",
      "Catat 1 usaha dirimu sendiri yang patut diapresiasi, sekecil apa pun.",
      "Catat 1 hal sederhana yang kamu nantikan besok.",
    ],
    interactiveTool: "journal",
    emotionVector: [0.95, 0.92, 0.4, 0.3, 0.2, 0.35, 0.85],
    timeVector:    [0.85, 0.7, 0.95, 0.75],
    idealIntensity: 0.4,
  },
  {
    id: "cool-down-release",
    title: "Pelepasan Emosi & Jeda 90 Detik",
    category: "movement",
    durationMinutes: 3,
    summary: "Salurkan rasa kesal atau marah secara aman sebelum merespons agar tidak menyesal kemudian.",
    steps: [
      "Berdiri atau renggangkan tangan selama 20 detik untuk melepas adrenalin.",
      "Tarik napas 4 detik, lalu hembuskan panjang selama 6 detik (ulangi 5x).",
      "Beri nama satu kebutuhan inti di balik rasa kesalmu (misal: butuh dihargai / butuh batas).",
    ],
    interactiveTool: "breathing",
    emotionVector: [0.05, 0.25, 0.35, 0.6, 0.98, 0.45, 0.2],
    timeVector:    [0.8, 0.9, 0.85, 0.6],
    idealIntensity: 0.8,
  },
];

export function getTimeBucket(date = new Date()): TimeBucket {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "late_night";
}

function timeBucketToVector(bucket: TimeBucket): [number, number, number, number] {
  switch (bucket) {
    case "morning":
      return [1, 0.35, 0.15, 0.1];
    case "afternoon":
      return [0.35, 1, 0.4, 0.1];
    case "evening":
      return [0.15, 0.4, 1, 0.45];
    case "late_night":
      return [0.1, 0.15, 0.5, 1];
  }
}

const TIME_LABELS_ID: Record<TimeBucket, string> = {
  morning: "pagi hari",
  afternoon: "siang hari",
  evening: "sore/malam",
  late_night: "larut malam",
};

const EMOTION_REASON_ID: Record<EmotionLabel, string> = {
  anxiety: "meredakan rasa cemas dan pikiran berlebih",
  sadness: "menemani rasa sedih dengan lembut",
  exhaustion: "memulihkan energi saat kamu kelelahan",
  anger: "mendinginkan emosi yang memuncak",
  calm: "menjaga ketenangan yang sedang kamu rasakan",
  joy: "merawat momentum positif hari ini",
  neutral: "menjaga keseimbangan harianmu",
};

export function recommendCopingStrategies(params: {
  emotionProbabilities: Record<EmotionLabel, number>;
  dominantEmotion: EmotionLabel;
  intensity?: number;
  date?: Date;
  feedbackHistory?: UserExerciseFeedbackSummary[];
  topK?: number;
}): RankedCopingRecommendation[] {
  const {
    emotionProbabilities,
    dominantEmotion,
    intensity = 0.55,
    date = new Date(),
    feedbackHistory = [],
    topK = 3,
  } = params;

  const userEmotionVec = EMOTION_LABELS.map((l) => emotionProbabilities[l] ?? 0);
  const timeBucket = getTimeBucket(date);
  const userTimeVec = timeBucketToVector(timeBucket);

  const feedbackMap = new Map<string, UserExerciseFeedbackSummary>();
  for (const fb of feedbackHistory) {
    feedbackMap.set(fb.exerciseId, fb);
  }

  const ranked = COPING_CATALOG.map((ex) => {
    const emotionSim = denseCosineSimilarity(userEmotionVec, ex.emotionVector);
    const timeSim = denseCosineSimilarity(userTimeVec, ex.timeVector);
    const intensityFit = 1 - Math.abs(intensity - ex.idealIntensity);

    // Personalized reinforcement lift from user's own past feedback
    const fb = feedbackMap.get(ex.id);
    let personalBoost = 0;
    let personalLiftLabel: string | null = null;

    if (fb && fb.totalRatings > 0) {
      // Bayesian smoothed helpfulness centered at 0.5
      const smoothedRate = (fb.helpfulRate * fb.totalRatings + 1) / (fb.totalRatings + 2);
      personalBoost += (smoothedRate - 0.5) * 0.45; // -0.22 to +0.22

      if (fb.avgMoodDelta !== null) {
        personalBoost += Math.max(-0.15, Math.min(0.25, fb.avgMoodDelta / 40));
        if (fb.avgMoodDelta >= 4) {
          personalLiftLabel = `Biasanya menaikkan moodmu +${Math.round(fb.avgMoodDelta)} poin`;
        } else if (fb.helpfulRate >= 0.7) {
          personalLiftLabel = `Terbukti membantu (${Math.round(fb.helpfulRate * 100)}% efektif untukmu)`;
        }
      } else if (fb.helpfulRate >= 0.7) {
        personalLiftLabel = `Pernah kamu tandai sangat membantu`;
      }
    }

    const rawScore =
      emotionSim * 0.58 +
      timeSim * 0.16 +
      intensityFit * 0.12 +
      Math.max(-0.15, Math.min(0.25, personalBoost)) +
      0.14;

    const matchScore = Math.max(42, Math.min(99, Math.round(rawScore * 100)));

    const reason = personalLiftLabel
      ? `Cocok untuk ${EMOTION_REASON_ID[dominantEmotion]} · ${personalLiftLabel}`
      : `Dipilih untuk ${EMOTION_REASON_ID[dominantEmotion]} di ${TIME_LABELS_ID[timeBucket]}`;

    const { emotionVector: _ev, timeVector: _tv, idealIntensity: _ii, ...publicExercise } = ex;

    return {
      exercise: publicExercise,
      matchScore,
      reason,
      personalLiftLabel,
      components: {
        emotionMatch: Number(emotionSim.toFixed(3)),
        timeMatch: Number(timeSim.toFixed(3)),
        personalBoost: Number(personalBoost.toFixed(3)),
      },
    };
  });

  return ranked.sort((a, b) => b.matchScore - a.matchScore).slice(0, topK);
}
