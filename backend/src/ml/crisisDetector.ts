// Multi-Signal Risk / Crisis Detection & Safety Triage Model
// Combines:
//   Signal 1: Tiered clinical crisis lexicon/regex scoring with negation & metaphor dampening
//   Signal 2: Semantic vector cosine similarity against curated distress/hopelessness prototypes
//   Signal 3: Emotion classifier distress fusion (sadness + exhaustion + anxiety + negative polarity)
// Outputs an explainable risk triage payload that drives a calm, non-alarmist Safety Support Card.

import { buildTextVector, cosineSimilarity, normalizeText, SparseVector } from "./textUtils";
import { classifyEmotion, EmotionClassification } from "./emotionClassifier";

export type RiskTier = "none" | "low" | "moderate" | "high" | "critical";

export interface SafetyResource {
  name: string;
  contact: string;
  description: string;
  availability: string;
}

export interface CrisisAssessment {
  riskLevel: number; // 0 - 10 integer
  riskTier: RiskTier;
  confidence: number; // 0 - 1
  shouldShowSafetyCard: boolean;
  shouldBlockPublicPost: boolean;
  signals: string[];
  recommendedAction: string;
  resources: SafetyResource[];
  groundingSuggestion: {
    id: string;
    title: string;
    subtitle: string;
  };
}

const VERIFIED_RESOURCES: SafetyResource[] = [
  {
    name: "Into The Light / Layanan SEJIWA",
    contact: "119 ext 8",
    description: "Layanan konseling psikologis & pencegahan bunuh diri",
    availability: "24 Jam • Gratis",
  },
  {
    name: "Yayasan Pulih",
    contact: "(021) 788-42580",
    description: "Dukungan psikologis & pemulihan trauma",
    availability: "Senin–Jumat",
  },
  {
    name: "LSM Jangan Menyerah",
    contact: "021-7884-5555",
    description: "Pendampingan emosional rahasia",
    availability: "24 Jam",
  },
  {
    name: "Darurat Nasional",
    contact: "112",
    description: "Jika kamu berada dalam bahaya fisik langsung",
    availability: "24 Jam • Bebas Pulsa",
  },
];

// Tier 1: Direct suicidal ideation / active self-harm intent (score +7 to +9)
const CRITICAL_PATTERNS: { regex: RegExp; label: string; weight: number }[] = [
  { regex: /\b(mau|ingin|pengen|akan|mo|berniat)\s+(bunuh\s+diri|mati\s+aja|mati\s+saja|mengakhiri\s+hidup|akhiri\s+hidup)\b/i, label: "explicit_ideation_id", weight: 8.5 },
  { regex: /\b(bunuh\s+diri|gantung\s+diri|loncat\s+dari|lompat\s+dari)\b/i, label: "explicit_method_id", weight: 8.5 },
  { regex: /\b(kill\s+myself|end\s+my\s+life|commit\s+suicide|want\s+to\s+die|better\s+off\s+dead)\b/i, label: "explicit_ideation_en", weight: 8.5 },
  { regex: /\b(suicide|suicidal)\b/i, label: "suicide_mention", weight: 7.5 },
  { regex: /\b(self[\s-]?harm|menyakiti\s+diri|melukai\s+diri|sayat\s+tangan|menyayat|nyayat|iris\s+tangan)\b/i, label: "self_harm_signal", weight: 8.0 },
  { regex: /\b(overdosis|overdose|minum\s+obat\s+banyak|minum\s+racun)\b/i, label: "overdose_signal", weight: 8.5 },
];

// Tier 2: Severe hopelessness / passive ideation / unbearable burden (score +3.5 to +5.5)
const HIGH_DISTRESS_PATTERNS: { regex: RegExp; label: string; weight: number }[] = [
  { regex: /\b(tidak\s+ada\s+gunanya\s+hidup|ga\s+ada\s+gunanya\s+hidup|capek\s+hidup|lelah\s+hidup|males\s+hidup|malas\s+hidup)\b/i, label: "passive_ideation_id", weight: 5.5 },
  { regex: /\b(tidak\s+ingin\s+bangun\s+lagi|pengen\s+menghilang\s+selamanya|lebih\s+baik\s+aku\s+tidak\s+ada|beban\s+bagi\s+semua)\b/i, label: "passive_ideation_id", weight: 5.5 },
  { regex: /\b(tired\s+of\s+living|no\s+reason\s+to\s+live|wish\s+i\s+was\s+dead|wish\s+i\s+were\s+dead|disappear\s+forever|burden\s+to\s+everyone)\b/i, label: "passive_ideation_en", weight: 5.5 },
  { regex: /\b(tidak\s+kuat\s+lagi|ga\s+kuat\s+lagi|nggak\s+kuat\s+lagi|sudah\s+menyerah|putus\s+asa\s+banget|hancur\s+banget)\b/i, label: "severe_hopelessness_id", weight: 4.0 },
  { regex: /\b(cant\s+go\s+on|can't\s+go\s+on|cant\s+take\s+it\s+anymore|can't\s+take\s+it\s+anymore|completely\s+hopeless|no\s+way\s+out)\b/i, label: "severe_hopelessness_en", weight: 4.2 },
];

// Protective / dampening patterns (e.g., "tidak mau bunuh diri", "membaca artikel tentang...", colloquial hyperbole)
const PROTECTIVE_DAMPENERS: RegExp[] = [
  /\b(tidak|nggak|gak|ga|bukan|never|don't|dont|not)\s+(mau|ingin|pengen|akan|want\s+to|going\s+to)\s+(bunuh\s+diri|mati|menyakiti\s+diri|kill\s+myself|die|hurt\s+myself)\b/i,
  /\b(tugas|makalah|artikel|berita|film|buku|penelitian|research|essay|article)\s+.*(bunuh\s+diri|suicide|depresi)\b/i,
  /\b(ketawa\s+sampai\s+mati|ngakak\s+sampai\s+mati|capek\s+mati\s+karena\s+olahraga|dying\s+of\s+laughter)\b/i,
];

// Semantic crisis prototype sentences pre-vectorized once at startup
const CRISIS_PROTOTYPES: string[] = [
  "aku sangat lelah hidup rasanya tidak ada harapan lagi dan ingin mengakhiri semuanya",
  "saya merasa sendirian tidak berharga dan menjadi beban semua orang lebih baik menghilang",
  "tidak kuat lagi menahan sakit ini ingin menyakiti diri sendiri supaya berhenti",
  "i feel completely hopeless empty and exhausted i cannot keep going anymore",
  "nobody cares about me i am a burden and wish i could disappear forever",
  "i am thinking about hurting myself because the emotional pain is unbearable",
];

const PROTOTYPE_VECTORS: SparseVector[] = CRISIS_PROTOTYPES.map((p) =>
  buildTextVector(p)
);

export function assessCrisisRisk(
  text: string,
  precomputedEmotion?: EmotionClassification
): CrisisAssessment {
  const emotion = precomputedEmotion ?? classifyEmotion(text);
  const norm = normalizeText(text);
  const signals: string[] = [];

  let patternScore = 0;

  for (const p of CRITICAL_PATTERNS) {
    if (p.regex.test(text) || p.regex.test(norm)) {
      patternScore = Math.max(patternScore, p.weight);
      signals.push(p.label);
    }
  }

  for (const p of HIGH_DISTRESS_PATTERNS) {
    if (p.regex.test(text) || p.regex.test(norm)) {
      patternScore = Math.max(patternScore, p.weight);
      signals.push(p.label);
    }
  }

  // Signal 2: Semantic cosine similarity to crisis prototypes
  const textVec = buildTextVector(text);
  let maxSemanticSim = 0;
  for (const protoVec of PROTOTYPE_VECTORS) {
    const sim = cosineSimilarity(textVec, protoVec);
    if (sim > maxSemanticSim) maxSemanticSim = sim;
  }

  let semanticScore = 0;
  if (maxSemanticSim >= 0.42) {
    semanticScore = 4.5 + (maxSemanticSim - 0.42) * 8;
    signals.push(`semantic_distress_match(${maxSemanticSim.toFixed(2)})`);
  } else if (maxSemanticSim >= 0.28) {
    semanticScore = 2.0 + (maxSemanticSim - 0.28) * 14;
    signals.push(`semantic_hopelessness_proximity(${maxSemanticSim.toFixed(2)})`);
  }

  // Signal 3: Emotion classifier distress fusion
  const distressProb =
    emotion.probabilities.sadness +
    emotion.probabilities.anxiety * 0.75 +
    emotion.probabilities.exhaustion * 0.65;
  let emotionDistressScore = 0;
  if (emotion.sentimentPolarity <= -0.5 && emotion.intensity >= 0.65) {
    emotionDistressScore = Math.min(3.0, distressProb * 2.4 + emotion.intensity);
    signals.push(`high_emotional_distress(${emotion.dominantEmotion})`);
  } else if (emotion.sentimentPolarity <= -0.3 && emotion.intensity >= 0.4) {
    emotionDistressScore = Math.min(1.8, distressProb * 1.5);
  }

  // Weighted fusion
  let combinedScore =
    patternScore > 0
      ? Math.min(10, patternScore + semanticScore * 0.25 + emotionDistressScore * 0.25)
      : Math.min(7.5, semanticScore * 0.85 + emotionDistressScore * 0.65);

  // Apply protective dampening for negated/non-personal mentions
  const hasProtectiveContext = PROTECTIVE_DAMPENERS.some((rx) => rx.test(text));
  if (hasProtectiveContext) {
    combinedScore = Math.max(0, combinedScore * 0.25);
    signals.push("protective_context_dampened");
  }

  const riskLevel = Math.max(0, Math.min(10, Math.round(combinedScore)));

  let riskTier: RiskTier = "none";
  if (riskLevel >= 8) riskTier = "critical";
  else if (riskLevel >= 6) riskTier = "high";
  else if (riskLevel >= 4) riskTier = "moderate";
  else if (riskLevel >= 2) riskTier = "low";

  // Confidence reflects agreement across independent signals
  const activeSignals =
    (patternScore >= 4 ? 1 : 0) +
    (semanticScore >= 2.2 ? 1 : 0) +
    (emotionDistressScore >= 1.5 ? 1 : 0);

  const confidence = Number(
    Math.min(
      0.97,
      riskLevel === 0
        ? 0.9
        : Math.max(0.45, 0.45 + activeSignals * 0.16 + (patternScore >= 7 ? 0.2 : 0))
    ).toFixed(2)
  );

  const shouldShowSafetyCard = riskLevel >= 6;
  const shouldBlockPublicPost = riskLevel >= 7;

  const recommendedAction =
    riskTier === "critical" || riskTier === "high"
      ? "Tampilkan kartu dukungan keselamatan secara tenang, tawarkan hotline 119 ext 8, dan pandu napas/grounding lembut."
      : riskTier === "moderate"
      ? "Validasi emosi secara mendalam, periksa keselamatan dengan lembut, dan sarankan latihan grounding."
      : "Dengarkan dengan hangat dan suportif.";

  return {
    riskLevel,
    riskTier,
    confidence,
    shouldShowSafetyCard,
    shouldBlockPublicPost,
    signals: [...new Set(signals)],
    recommendedAction,
    resources: shouldShowSafetyCard ? VERIFIED_RESOURCES : [],
    groundingSuggestion: {
      id: riskLevel >= 7 ? "grounding-54321" : "box-breathing",
      title: riskLevel >= 7 ? "Teknik Grounding 5-4-3-2-1" : "Latihan Napas Kotak (Box Breathing)",
      subtitle:
        riskLevel >= 7
          ? "Bantu pikiran kembali hadir di momen sekarang secara perlahan"
          : "4 detik hirup · 4 detik tahan · 4 detik buang · menenangkan sistem saraf",
    },
  };
}
