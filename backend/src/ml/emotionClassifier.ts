// Real-Time Emotion & Sentiment Classification Engine (Bilingual: Bahasa Indonesia + English)
// Classifies messages and journal entries into calibrated probabilities across 7 granular
// mental-health-relevant emotions, sentiment polarity [-1, 1], intensity [0, 1], and
// explainable contributing signals.

import {
  DIMINISHER_TOKENS,
  INTENSIFIER_TOKENS,
  NEGATION_TOKENS,
  normalizeText,
  tokenize,
} from "./textUtils";

export const EMOTION_LABELS = [
  "joy",
  "calm",
  "sadness",
  "anxiety",
  "anger",
  "exhaustion",
  "neutral",
] as const;

export type EmotionLabel = (typeof EMOTION_LABELS)[number];

export interface EmotionClassification {
  dominantEmotion: EmotionLabel;
  dominantEmotionId: string; // Indonesian display label
  probabilities: Record<EmotionLabel, number>;
  sentimentPolarity: number; // -1.0 (very negative) to +1.0 (very positive)
  sentimentLabel: "positive" | "neutral" | "negative";
  intensity: number; // 0.0 to 1.0
  confidence: number; // 0.0 to 1.0
  detectedThemes: string[];
  topSignals: string[];
}

export const EMOTION_LABELS_ID: Record<EmotionLabel, string> = {
  joy: "Bahagia",
  calm: "Tenang",
  sadness: "Sedih",
  anxiety: "Cemas",
  anger: "Marah",
  exhaustion: "Lelah",
  neutral: "Netral",
};

interface WeightedTerm {
  pattern: string;
  weight: number;
}

// Curated bilingual mental-health emotion lexicons (phrases + stems)
const EMOTION_LEXICON: Record<Exclude<EmotionLabel, "neutral">, WeightedTerm[]> = {
  joy: [
    { pattern: "bahagia", weight: 2.2 },
    { pattern: "senang", weight: 2.0 },
    { pattern: "gembira", weight: 2.1 },
    { pattern: "bersyukur", weight: 2.2 },
    { pattern: "syukur", weight: 1.8 },
    { pattern: "bangga", weight: 1.9 },
    { pattern: "semangat", weight: 1.8 },
    { pattern: "optimis", weight: 1.9 },
    { pattern: "antusias", weight: 1.9 },
    { pattern: "berhasil", weight: 1.7 },
    { pattern: "lulus", weight: 1.6 },
    { pattern: "seru", weight: 1.5 },
    { pattern: "lega", weight: 1.5 },
    { pattern: "terharu", weight: 1.4 },
    { pattern: "senyum", weight: 1.4 },
    { pattern: "ketawa", weight: 1.5 },
    { pattern: "menyenangkan", weight: 1.8 },
    { pattern: "happy", weight: 2.1 },
    { pattern: "joyful", weight: 2.2 },
    { pattern: "grateful", weight: 2.2 },
    { pattern: "thankful", weight: 2.0 },
    { pattern: "excited", weight: 2.0 },
    { pattern: "proud", weight: 1.9 },
    { pattern: "hopeful", weight: 1.8 },
    { pattern: "wonderful", weight: 1.8 },
    { pattern: "great", weight: 1.4 },
    { pattern: "amazing", weight: 1.8 },
    { pattern: "loved", weight: 1.9 },
    { pattern: "blessed", weight: 1.8 },
  ],
  calm: [
    { pattern: "tenang", weight: 2.3 },
    { pattern: "damai", weight: 2.2 },
    { pattern: "nyaman", weight: 1.9 },
    { pattern: "santai", weight: 1.8 },
    { pattern: "rileks", weight: 2.0 },
    { pattern: "relax", weight: 1.9 },
    { pattern: "tenteram", weight: 2.2 },
    { pattern: "tentram", weight: 2.2 },
    { pattern: "stabil", weight: 1.7 },
    { pattern: "fokus", weight: 1.4 },
    { pattern: "jernih", weight: 1.6 },
    { pattern: "ikhlaskan", weight: 1.8 },
    { pattern: "ikhlas", weight: 1.9 },
    { pattern: "menerima", weight: 1.4 },
    { pattern: "cukup baik", weight: 1.7 },
    { pattern: "lebih baik", weight: 1.6 },
    { pattern: "membaik", weight: 1.8 },
    { pattern: "calm", weight: 2.3 },
    { pattern: "peaceful", weight: 2.3 },
    { pattern: "grounded", weight: 2.1 },
    { pattern: "relaxed", weight: 2.0 },
    { pattern: "serene", weight: 2.1 },
    { pattern: "balanced", weight: 1.8 },
    { pattern: "better", weight: 1.4 },
    { pattern: "relieved", weight: 1.8 },
    { pattern: "mindful", weight: 1.7 },
  ],
  sadness: [
    { pattern: "sedih", weight: 2.3 },
    { pattern: "nangis", weight: 2.2 },
    { pattern: "menangis", weight: 2.2 },
    { pattern: "kesepian", weight: 2.3 },
    { pattern: "sendirian", weight: 1.9 },
    { pattern: "sepi", weight: 1.8 },
    { pattern: "hampa", weight: 2.4 },
    { pattern: "kosong", weight: 2.1 },
    { pattern: "kecewa", weight: 1.9 },
    { pattern: "patah hati", weight: 2.3 },
    { pattern: "sakit hati", weight: 2.0 },
    { pattern: "murung", weight: 2.1 },
    { pattern: "galau", weight: 1.7 },
    { pattern: "terpuruk", weight: 2.5 },
    { pattern: "putus asa", weight: 2.6 },
    { pattern: "tidak berharga", weight: 2.6 },
    { pattern: "gagal", weight: 1.8 },
    { pattern: "kehilangan", weight: 2.1 },
    { pattern: "duka", weight: 2.3 },
    { pattern: "depresi", weight: 2.5 },
    { pattern: "menyesal", weight: 1.8 },
    { pattern: "sad", weight: 2.2 },
    { pattern: "lonely", weight: 2.3 },
    { pattern: "alone", weight: 1.8 },
    { pattern: "crying", weight: 2.2 },
    { pattern: "cry", weight: 1.9 },
    { pattern: "empty", weight: 2.2 },
    { pattern: "hopeless", weight: 2.6 },
    { pattern: "heartbroken", weight: 2.3 },
    { pattern: "depressed", weight: 2.5 },
    { pattern: "worthless", weight: 2.6 },
    { pattern: "miserable", weight: 2.3 },
    { pattern: "grief", weight: 2.3 },
    { pattern: "down", weight: 1.4 },
  ],
  anxiety: [
    { pattern: "cemas", weight: 2.4 },
    { pattern: "khawatir", weight: 2.1 },
    { pattern: "panik", weight: 2.5 },
    { pattern: "takut", weight: 2.1 },
    { pattern: "gelisah", weight: 2.2 },
    { pattern: "deg-degan", weight: 2.0 },
    { pattern: "degdegan", weight: 2.0 },
    { pattern: "overthinking", weight: 2.4 },
    { pattern: "overthink", weight: 2.4 },
    { pattern: "stres", weight: 2.1 },
    { pattern: "stress", weight: 2.1 },
    { pattern: "tertekan", weight: 2.2 },
    { pattern: "terbebani", weight: 2.1 },
    { pattern: "tegang", weight: 1.9 },
    { pattern: "grogi", weight: 1.8 },
    { pattern: "gugup", weight: 1.8 },
    { pattern: "sesak", weight: 2.1 },
    { pattern: "bingung", weight: 1.5 },
    { pattern: "was-was", weight: 2.1 },
    { pattern: "parno", weight: 2.1 },
    { pattern: "insecure", weight: 2.0 },
    { pattern: "takut gagal", weight: 2.4 },
    { pattern: "anxious", weight: 2.4 },
    { pattern: "anxiety", weight: 2.5 },
    { pattern: "worried", weight: 2.1 },
    { pattern: "worry", weight: 2.0 },
    { pattern: "panic", weight: 2.5 },
    { pattern: "nervous", weight: 2.0 },
    { pattern: "scared", weight: 2.1 },
    { pattern: "overwhelmed", weight: 2.3 },
    { pattern: "stressed", weight: 2.1 },
    { pattern: "restless", weight: 2.0 },
    { pattern: "dread", weight: 2.3 },
    { pattern: "afraid", weight: 2.0 },
  ],
  anger: [
    { pattern: "marah", weight: 2.4 },
    { pattern: "kesal", weight: 2.1 },
    { pattern: "kesel", weight: 2.1 },
    { pattern: "jengkel", weight: 2.0 },
    { pattern: "emosi", weight: 1.7 },
    { pattern: "benci", weight: 2.3 },
    { pattern: "muak", weight: 2.3 },
    { pattern: "geram", weight: 2.2 },
    { pattern: "dongkol", weight: 2.0 },
    { pattern: "frustrasi", weight: 2.1 },
    { pattern: "frustasi", weight: 2.1 },
    { pattern: "sebal", weight: 1.9 },
    { pattern: "sebel", weight: 1.9 },
    { pattern: "tidak adil", weight: 2.0 },
    { pattern: "ga adil", weight: 2.0 },
    { pattern: "menyebalkan", weight: 1.9 },
    { pattern: "nyebelin", weight: 1.9 },
    { pattern: "angry", weight: 2.4 },
    { pattern: "furious", weight: 2.5 },
    { pattern: "frustrated", weight: 2.1 },
    { pattern: "annoyed", weight: 1.9 },
    { pattern: "irritated", weight: 2.0 },
    { pattern: "hate", weight: 2.2 },
    { pattern: "mad", weight: 2.0 },
    { pattern: "resentful", weight: 2.1 },
    { pattern: "unfair", weight: 1.8 },
  ],
  exhaustion: [
    { pattern: "lelah", weight: 2.3 },
    { pattern: "capek", weight: 2.3 },
    { pattern: "cape", weight: 2.2 },
    { pattern: "burnout", weight: 2.6 },
    { pattern: "burn out", weight: 2.6 },
    { pattern: "kelelahan", weight: 2.4 },
    { pattern: "letih", weight: 2.2 },
    { pattern: "lesu", weight: 2.0 },
    { pattern: "ngantuk", weight: 1.7 },
    { pattern: "kurang tidur", weight: 2.2 },
    { pattern: "insomnia", weight: 2.3 },
    { pattern: "susah tidur", weight: 2.2 },
    { pattern: "tidak bertenaga", weight: 2.3 },
    { pattern: "habis energi", weight: 2.4 },
    { pattern: "jenuh", weight: 2.1 },
    { pattern: "bosan", weight: 1.5 },
    { pattern: "kewalahan", weight: 2.2 },
    { pattern: "mati rasa", weight: 2.3 },
    { pattern: "tired", weight: 2.2 },
    { pattern: "exhausted", weight: 2.5 },
    { pattern: "drained", weight: 2.4 },
    { pattern: "fatigued", weight: 2.3 },
    { pattern: "sleepy", weight: 1.7 },
    { pattern: "sleepless", weight: 2.2 },
    { pattern: "numb", weight: 2.2 },
    { pattern: "worn out", weight: 2.4 },
    { pattern: "depleted", weight: 2.3 },
  ],
};

// Domain theme extractor for college/teen mental health contexts
const THEME_LEXICON: Record<string, string[]> = {
  "tekanan akademik": [
    "kuliah", "tugas", "skripsi", "ujian", "uts", "uas", "nilai", "ipk",
    "dosen", "sekolah", "pr", "deadline", "exam", "study", "college",
    "assignment", "thesis", "grades", "academic", "kampus",
  ],
  "pekerjaan & karir": [
    "kerja", "kantor", "magang", "bos", "atasan", "gaji", "karir", "lamaran",
    "interview", "work", "job", "career", "internship", "boss", "office",
  ],
  "hubungan & sosial": [
    "teman", "sahabat", "pacar", "mantan", "pasangan", "cinta", "putus",
    "pertemanan", "sosial", "kesepian", "dikucilkan", "bully", "friend",
    "relationship", "partner", "breakup", "lonely", "social",
  ],
  "keluarga": [
    "orang tua", "ortu", "ibu", "mama", "bunda", "ayah", "papa", "bapak",
    "kakak", "adik", "keluarga", "rumah", "family", "parents", "mom", "dad",
  ],
  "tidur & energi": [
    "tidur", "insomnia", "begadang", "ngantuk", "capek", "lelah", "burnout",
    "energi", "sleep", "tired", "exhausted", "rest", "mimpi buruk",
  ],
  "harga diri & ekspektasi": [
    "insecure", "gagal", "bandingkan", "ekspektasi", "sempurna", "perfeksionis",
    "percaya diri", "minder", "tidak cukup", "worthless", "confidence",
    "imposter", "self-esteem", "expectations",
  ],
  "masa depan": [
    "masa depan", "bingung", "arah hidup", "quarter life", "future",
    "uncertain", "tujuan hidup", "takut dewasa",
  ],
};

const POLARITY_WEIGHTS: Record<EmotionLabel, number> = {
  joy: 1.0,
  calm: 0.7,
  neutral: 0.0,
  exhaustion: -0.45,
  anxiety: -0.65,
  anger: -0.75,
  sadness: -0.85,
};

function hasNegationBefore(tokens: string[], idx: number): boolean {
  const start = Math.max(0, idx - 3);
  for (let i = start; i < idx; i++) {
    if (NEGATION_TOKENS.has(tokens[i])) return true;
  }
  return false;
}

function getModifierMultiplier(tokens: string[], idx: number): number {
  let mult = 1.0;
  const start = Math.max(0, idx - 2);
  const end = Math.min(tokens.length - 1, idx + 2);
  for (let i = start; i <= end; i++) {
    if (i === idx) continue;
    if (INTENSIFIER_TOKENS[tokens[i]]) {
      mult = Math.max(mult, INTENSIFIER_TOKENS[tokens[i]]);
    } else if (DIMINISHER_TOKENS[tokens[i]]) {
      mult = Math.min(mult, DIMINISHER_TOKENS[tokens[i]]);
    }
  }
  return mult;
}

export function classifyEmotion(text: string): EmotionClassification {
  const norm = normalizeText(text);
  const tokens = tokenize(text);

  const rawScores: Record<EmotionLabel, number> = {
    joy: 0,
    calm: 0,
    sadness: 0,
    anxiety: 0,
    anger: 0,
    exhaustion: 0,
    neutral: 0.75, // Baseline prior for neutral when no strong emotional cues exist
  };

  const signalContributions: { token: string; emotion: EmotionLabel; score: number }[] = [];

  for (const emotion of Object.keys(EMOTION_LEXICON) as Exclude<EmotionLabel, "neutral">[]) {
    for (const item of EMOTION_LEXICON[emotion]) {
      if (item.pattern.includes(" ")) {
        // Multi-word phrase matching
        const idx = norm.indexOf(item.pattern);
        if (idx !== -1) {
          const prefixTokens = norm.slice(0, idx).trim().split(/\s+/).filter(Boolean);
          const negated =
            prefixTokens.length > 0 &&
            prefixTokens.slice(-2).some((t) => NEGATION_TOKENS.has(t));

          if (negated) {
            if (emotion === "joy" || emotion === "calm") {
              rawScores.sadness += item.weight * 0.55;
              rawScores.anxiety += item.weight * 0.45;
              signalContributions.push({ token: `tidak ${item.pattern}`, emotion: "anxiety", score: item.weight * 0.6 });
            } else {
              rawScores.calm += item.weight * 0.4;
            }
          } else {
            rawScores[emotion] += item.weight * 1.15;
            signalContributions.push({ token: item.pattern, emotion, score: item.weight * 1.15 });
          }
        }
      } else {
        // Single token exact/prefix match with negation & intensifier scope
        for (let i = 0; i < tokens.length; i++) {
          const tok = tokens[i];
          const matches =
            tok === item.pattern ||
            (item.pattern.length >= 5 && tok.startsWith(item.pattern));

          if (!matches) continue;

          const negated = hasNegationBefore(tokens, i);
          const mod = getModifierMultiplier(tokens, i);
          const score = item.weight * mod;

          if (negated) {
            if (emotion === "joy" || emotion === "calm") {
              rawScores.sadness += score * 0.55;
              rawScores.anxiety += score * 0.45;
              signalContributions.push({ token: `tidak ${tok}`, emotion: "sadness", score: score * 0.6 });
            } else {
              rawScores.calm += score * 0.45;
              signalContributions.push({ token: `tidak ${tok}`, emotion: "calm", score: score * 0.45 });
            }
          } else {
            rawScores[emotion] += score;
            signalContributions.push({ token: tok, emotion, score });
          }
        }
      }
    }
  }

  // Punctuation / emphasis arousal signals
  const exclamationCount = (text.match(/!/g) || []).length;
  const questionCount = (text.match(/\?/g) || []).length;
  if (exclamationCount >= 2) {
    if (rawScores.anger > 0) rawScores.anger *= 1.15;
    if (rawScores.anxiety > 0) rawScores.anxiety *= 1.15;
    if (rawScores.joy > 0) rawScores.joy *= 1.15;
  }
  if (questionCount >= 2 && rawScores.anxiety > 0) {
    rawScores.anxiety += 0.4;
  }

  // If strong emotional signals were detected, reduce neutral prior so probabilities stay crisp
  const totalEmotionalSignal =
    rawScores.joy +
    rawScores.calm +
    rawScores.sadness +
    rawScores.anxiety +
    rawScores.anger +
    rawScores.exhaustion;

  if (totalEmotionalSignal > 1.5) {
    rawScores.neutral = Math.max(0.15, 0.75 - totalEmotionalSignal * 0.12);
  }

  // Softmax with temperature calibration (T = 1.35 for realistic distributions)
  const temperature = 1.35;
  const maxLogit = Math.max(...EMOTION_LABELS.map((l) => rawScores[l]));
  const expValues: Record<EmotionLabel, number> = {} as Record<EmotionLabel, number>;
  let expSum = 0;

  for (const label of EMOTION_LABELS) {
    const val = Math.exp((rawScores[label] - maxLogit) / temperature);
    expValues[label] = val;
    expSum += val;
  }

  const probabilities: Record<EmotionLabel, number> = {} as Record<EmotionLabel, number>;
  for (const label of EMOTION_LABELS) {
    probabilities[label] = Number((expValues[label] / expSum).toFixed(4));
  }

  // Determine dominant emotion
  let dominantEmotion: EmotionLabel = "neutral";
  let highestProb = -1;
  for (const label of EMOTION_LABELS) {
    if (probabilities[label] > highestProb) {
      highestProb = probabilities[label];
      dominantEmotion = label;
    }
  }

  // Sentiment polarity: weighted expectation across emotion distribution
  let sentimentPolarity = 0;
  for (const label of EMOTION_LABELS) {
    sentimentPolarity += probabilities[label] * POLARITY_WEIGHTS[label];
  }
  sentimentPolarity = Number(Math.max(-1, Math.min(1, sentimentPolarity)).toFixed(3));

  const sentimentLabel: "positive" | "neutral" | "negative" =
    sentimentPolarity > 0.16
      ? "positive"
      : sentimentPolarity < -0.16
      ? "negative"
      : "neutral";

  // Intensity scales logarithmically with total matched emotional weight
  const intensity = Number(
    Math.min(1, 1 - Math.exp(-totalEmotionalSignal / 4.2)).toFixed(3)
  );

  // Confidence combines dominance margin and signal presence
  const sortedProbs = Object.values(probabilities).sort((a, b) => b - a);
  const margin = sortedProbs[0] - (sortedProbs[1] || 0);
  const confidence = Number(
    Math.min(0.98, Math.max(0.35, 0.45 + margin * 0.9 + (totalEmotionalSignal > 0 ? 0.12 : 0))).toFixed(3)
  );

  // Detect domain themes
  const detectedThemes: string[] = [];
  for (const [theme, keywords] of Object.entries(THEME_LEXICON)) {
    if (keywords.some((kw) => norm.includes(kw))) {
      detectedThemes.push(theme);
    }
  }

  const topSignals = signalContributions
    .sort((a, b) => b.score - a.score)
    .map((s) => s.token)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .slice(0, 5);

  return {
    dominantEmotion,
    dominantEmotionId: EMOTION_LABELS_ID[dominantEmotion],
    probabilities,
    sentimentPolarity,
    sentimentLabel,
    intensity,
    confidence,
    detectedThemes: detectedThemes.slice(0, 4),
    topSignals,
  };
}
