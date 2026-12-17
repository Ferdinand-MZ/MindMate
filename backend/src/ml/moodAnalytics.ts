// Mood Forecasting, Pattern Recognition, Anomaly Detection & Trigger Extraction
// Operates on PostgreSQL time-series mood, emotion_logs, journal, and activity records.

import { extractTopTfIdfTerms } from "./textUtils";
import { classifyEmotion, EMOTION_LABELS, EMOTION_LABELS_ID, EmotionLabel } from "./emotionClassifier";

export interface MoodPoint {
  score: number;
  note?: string | null;
  timestamp: Date;
}

export interface JournalDoc {
  content: string;
  themes?: string[] | null;
  createdAt: Date;
}

export interface EmotionLogDoc {
  dominantEmotion: string;
  probabilities: Record<string, number>;
  sentimentPolarity: number;
  triggers?: string[];
  createdAt: Date;
}

export interface ActivityPoint {
  type: string;
  timestamp: Date;
}

export interface DailySeriesPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g., "12 Des"
  score: number;
  sma7: number;
  ema7: number;
  isAnomaly: boolean;
  zScore: number;
}

export interface ForecastPoint {
  date: string;
  label: string;
  predictedScore: number;
  low: number;
  high: number;
}

export interface MoodAnomaly {
  date: string;
  label: string;
  score: number;
  baseline: number;
  drop: number;
  severity: "mild" | "notable";
  message: string;
}

export interface TriggerInsight {
  topic: string;
  mentions: number;
  avgMoodWhenMentioned: number | null;
  dominantEmotion: string;
  explanation: string;
}

export interface FullMoodAnalytics {
  totalMoodEntries: number;
  thisWeekAvg: number | null;
  lastWeekAvg: number | null;
  trendSlopePerWeek: number; // positive = improving, negative = declining
  trendDirection: "improving" | "steady" | "dipping";
  volatility: number; // standard deviation
  dailySeries: DailySeriesPoint[];
  forecast3Days: ForecastPoint[];
  anomalies: MoodAnomaly[];
  dayOfWeekProfile: { day: number; name: string; shortName: string; avg: number | null; count: number }[];
  worstDayOfWeek: { day: number; name: string; avg: number; count: number } | null;
  bestDayOfWeek: { day: number; name: string; avg: number; count: number } | null;
  worstTimeOfDay: { hour: number; label: string; avg: number } | null;
  bestTimeOfDay: { hour: number; label: string; avg: number } | null;
  helpfulActivities: string[];
  emotionBreakdown: { emotion: EmotionLabel; label: string; percentage: number }[];
  triggers: TriggerInsight[];
  headlineInsight: string;
  generatedAt: Date;
}

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const HOUR_LABELS: Record<number, string> = {
  0: "tengah malam",
  6: "pagi-pagi",
  9: "pagi",
  12: "siang",
  15: "sore awal",
  18: "sore",
  21: "malam",
};

function toDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortIdDate(d: Date): string {
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function computeMoodAnalytics(params: {
  moods: MoodPoint[];
  journals: JournalDoc[];
  emotionLogs: EmotionLogDoc[];
  activities: ActivityPoint[];
}): FullMoodAnalytics {
  const { moods, journals, emotionLogs, activities } = params;
  const sortedMoods = [...moods].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  // ── 1. Aggregate moods by calendar day ──────────────────────────────────────
  const byDay = new Map<string, { dateObj: Date; scores: number[] }>();
  for (const m of sortedMoods) {
    const dt = new Date(m.timestamp);
    const key = toDateKey(dt);
    const existing = byDay.get(key);
    if (existing) {
      existing.scores.push(m.score);
    } else {
      byDay.set(key, { dateObj: dt, scores: [m.score] });
    }
  }

  const dailyRaw = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, info]) => ({
      date,
      dateObj: info.dateObj,
      label: formatShortIdDate(info.dateObj),
      score: Math.round(info.scores.reduce((s, v) => s + v, 0) / info.scores.length),
    }));

  // ── 2. Rolling 7-day SMA, EMA, Z-score anomaly detection ────────────────────
  const alpha = 2 / (7 + 1);
  let prevEma = dailyRaw[0]?.score ?? 50;
  const anomalies: MoodAnomaly[] = [];

  const dailySeries: DailySeriesPoint[] = dailyRaw.map((pt, idx) => {
    const windowStart = Math.max(0, idx - 6);
    const windowSlice = dailyRaw.slice(windowStart, idx + 1).map((x) => x.score);
    const sma7 = windowSlice.reduce((s, v) => s + v, 0) / windowSlice.length;

    const ema7 = idx === 0 ? pt.score : alpha * pt.score + (1 - alpha) * prevEma;
    prevEma = ema7;

    // Compare against prior baseline (excluding today) for anomaly detection
    let zScore = 0;
    let isAnomaly = false;
    if (idx >= 3) {
      const priorSlice = dailyRaw.slice(Math.max(0, idx - 7), idx).map((x) => x.score);
      const mean = priorSlice.reduce((s, v) => s + v, 0) / priorSlice.length;
      const variance =
        priorSlice.reduce((s, v) => s + (v - mean) ** 2, 0) / priorSlice.length;
      const std = Math.max(6, Math.sqrt(variance));
      zScore = Number(((pt.score - mean) / std).toFixed(2));
      const drop = Math.round(mean - pt.score);

      if (zScore <= -1.45 && drop >= 15) {
        isAnomaly = true;
        anomalies.push({
          date: pt.date,
          label: pt.label,
          score: pt.score,
          baseline: Math.round(mean),
          drop,
          severity: drop >= 25 ? "notable" : "mild",
          message: `Suasana hatimu sempat turun ${drop} poin pada ${pt.label} dibanding rata-rata sebelumnya (${Math.round(mean)}).`,
        });
      }
    }

    return {
      date: pt.date,
      label: pt.label,
      score: pt.score,
      sma7: Number(sma7.toFixed(1)),
      ema7: Number(ema7.toFixed(1)),
      isAnomaly,
      zScore,
    };
  });

  // ── 3. Day-of-week & Time-of-day profiles ───────────────────────────────────
  const dayScores: Record<number, number[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const m of sortedMoods) {
    dayScores[new Date(m.timestamp).getDay()].push(m.score);
  }

  const dayOfWeekProfile = Array.from({ length: 7 }, (_, d) => {
    const scores = dayScores[d];
    return {
      day: d,
      name: DAY_NAMES[d],
      shortName: DAY_SHORT[d],
      avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      count: scores.length,
    };
  });

  const populatedDays = dayOfWeekProfile
    .filter((d): d is { day: number; name: string; shortName: string; avg: number; count: number } => d.avg !== null)
    .sort((a, b) => a.avg - b.avg);

  const worstDayOfWeek = populatedDays[0] ?? null;
  const bestDayOfWeek = populatedDays.length > 0 ? populatedDays[populatedDays.length - 1] : null;

  const BUCKETS = [0, 6, 9, 12, 15, 18, 21];
  const hourBuckets: Record<number, number[]> = {};
  BUCKETS.forEach((b) => (hourBuckets[b] = []));
  for (const m of sortedMoods) {
    const h = new Date(m.timestamp).getHours();
    const bucket = BUCKETS.reduce((prev, curr) =>
      Math.abs(curr - h) < Math.abs(prev - h) ? curr : prev
    );
    hourBuckets[bucket].push(m.score);
  }
  const populatedHours = Object.entries(hourBuckets)
    .filter(([, s]) => s.length > 0)
    .map(([h, s]) => ({
      hour: parseInt(h, 10),
      label: HOUR_LABELS[parseInt(h, 10)] ?? `${h}:00`,
      avg: Math.round(s.reduce((a, b) => a + b, 0) / s.length),
    }))
    .sort((a, b) => a.avg - b.avg);

  const worstTimeOfDay = populatedHours[0] ?? null;
  const bestTimeOfDay = populatedHours.length > 0 ? populatedHours[populatedHours.length - 1] : null;

  // ── 4. Weighted Linear Regression + Day-of-Week 3-Day Forecast ──────────────
  const allScores = dailySeries.map((d) => d.score);
  const overallMean =
    allScores.length > 0
      ? allScores.reduce((a, b) => a + b, 0) / allScores.length
      : 60;
  const volatility =
    allScores.length > 1
      ? Number(
          Math.sqrt(
            allScores.reduce((s, v) => s + (v - overallMean) ** 2, 0) / allScores.length
          ).toFixed(1)
        )
      : 0;

  let slopePerDay = 0;
  let intercept = overallMean;
  const recentForTrend = dailySeries.slice(-14);
  if (recentForTrend.length >= 3) {
    const n = recentForTrend.length;
    let sumW = 0, sumWX = 0, sumWY = 0, sumWXX = 0, sumWXY = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.5 + (i + 1) / n; // recency weighting
      const x = i;
      const y = recentForTrend[i].score;
      sumW += w;
      sumWX += w * x;
      sumWY += w * y;
      sumWXX += w * x * x;
      sumWXY += w * x * y;
    }
    const denom = sumW * sumWXX - sumWX * sumWX;
    if (Math.abs(denom) > 1e-6) {
      slopePerDay = (sumW * sumWXY - sumWX * sumWY) / denom;
      // Dampen extreme slopes for realistic mental health forecasts
      slopePerDay = Math.max(-3.5, Math.min(3.5, slopePerDay));
      intercept = (sumWY - slopePerDay * sumWX) / sumW;
    }
  }

  const trendSlopePerWeek = Number((slopePerDay * 7).toFixed(1));
  const trendDirection: "improving" | "steady" | "dipping" =
    trendSlopePerWeek >= 3 ? "improving" : trendSlopePerWeek <= -3 ? "dipping" : "steady";

  const forecast3Days: ForecastPoint[] = [];
  if (dailySeries.length >= 3) {
    const lastDate = new Date(dailyRaw[dailyRaw.length - 1].dateObj);
    const baseIdx = recentForTrend.length - 1;
    const bandWidth = Math.max(7, Math.min(18, Math.round(volatility * 0.75)));

    for (let step = 1; step <= 3; step++) {
      const nextDate = new Date(lastDate);
      nextDate.setDate(lastDate.getDate() + step);
      const dow = nextDate.getDay();
      const dowAvg = dayOfWeekProfile[dow].avg;
      const seasonalOffset = dowAvg !== null ? (dowAvg - overallMean) * 0.35 : 0;

      const linearPred = intercept + slopePerDay * (baseIdx + step);
      const predicted = Math.max(10, Math.min(98, Math.round(linearPred + seasonalOffset)));

      forecast3Days.push({
        date: toDateKey(nextDate),
        label: `${DAY_SHORT[dow]}, ${formatShortIdDate(nextDate)}`,
        predictedScore: predicted,
        low: Math.max(5, predicted - bandWidth),
        high: Math.min(100, predicted + bandWidth),
      });
    }
  }

  // ── 5. Week-over-week averages & helpful activities ─────────────────────────
  const now = new Date();
  const oneWeekAgo = new Date(now);
  oneWeekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(now.getDate() - 14);

  const thisWeekMoods = sortedMoods.filter((m) => new Date(m.timestamp) >= oneWeekAgo);
  const lastWeekMoods = sortedMoods.filter(
    (m) => new Date(m.timestamp) >= twoWeeksAgo && new Date(m.timestamp) < oneWeekAgo
  );

  const thisWeekAvg = thisWeekMoods.length
    ? Math.round(thisWeekMoods.reduce((s, m) => s + m.score, 0) / thisWeekMoods.length)
    : null;
  const lastWeekAvg = lastWeekMoods.length
    ? Math.round(lastWeekMoods.reduce((s, m) => s + m.score, 0) / lastWeekMoods.length)
    : null;

  const highMoodTimes = sortedMoods
    .filter((m) => m.score >= 65)
    .map((m) => new Date(m.timestamp).getTime());
  const actCounts: Record<string, number> = {};
  for (const a of activities) {
    const t = new Date(a.timestamp).getTime();
    if (highMoodTimes.some((ht) => Math.abs(ht - t) <= 86400000)) {
      actCounts[a.type] = (actCounts[a.type] || 0) + 1;
    }
  }
  const helpfulActivities = Object.entries(actCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([type]) => type);

  // ── 6. Emotion Breakdown (from emotion_logs + on-the-fly journal/note fallback)
  const emotionAccum: Record<EmotionLabel, number> = {
    joy: 0,
    calm: 0,
    sadness: 0,
    anxiety: 0,
    anger: 0,
    exhaustion: 0,
    neutral: 0,
  };
  let emotionSamples = 0;

  for (const log of emotionLogs) {
    for (const lbl of EMOTION_LABELS) {
      emotionAccum[lbl] += Number(log.probabilities?.[lbl] ?? 0);
    }
    emotionSamples++;
  }

  // If emotion_logs is still light, also classify recent journal texts & mood notes
  if (emotionSamples < 3) {
    for (const j of journals.slice(0, 10)) {
      if (!j.content?.trim()) continue;
      const cls = classifyEmotion(j.content);
      for (const lbl of EMOTION_LABELS) emotionAccum[lbl] += cls.probabilities[lbl];
      emotionSamples++;
    }
    for (const m of sortedMoods.slice(-10)) {
      if (!m.note?.trim()) continue;
      const cls = classifyEmotion(m.note);
      for (const lbl of EMOTION_LABELS) emotionAccum[lbl] += cls.probabilities[lbl];
      emotionSamples++;
    }
  }

  const emotionBreakdown = EMOTION_LABELS.map((emotion) => ({
    emotion,
    label: EMOTION_LABELS_ID[emotion],
    percentage:
      emotionSamples > 0
        ? Math.round((emotionAccum[emotion] / emotionSamples) * 100)
        : 0,
  })).sort((a, b) => b.percentage - a.percentage);

  // ── 7. TF-IDF Trigger & Topic Extraction from journals + mood notes ─────────
  const textDocs: { text: string; date: Date; linkedMoodScore: number | null }[] = [];
  for (const j of journals) {
    if (!j.content?.trim()) continue;
    const jKey = toDateKey(new Date(j.createdAt));
    const sameDayMood = byDay.get(jKey);
    const linkedScore = sameDayMood
      ? Math.round(sameDayMood.scores.reduce((a, b) => a + b, 0) / sameDayMood.scores.length)
      : null;
    textDocs.push({ text: j.content, date: new Date(j.createdAt), linkedMoodScore: linkedScore });
  }
  for (const m of sortedMoods) {
    if (!m.note?.trim()) continue;
    textDocs.push({ text: m.note, date: new Date(m.timestamp), linkedMoodScore: m.score });
  }

  const topTerms = extractTopTfIdfTerms(
    textDocs.map((d) => d.text),
    6
  );

  const triggers: TriggerInsight[] = topTerms.map((item) => {
    const matchingDocs = textDocs.filter((d) =>
      d.text.toLowerCase().includes(item.term.toLowerCase())
    );
    const scores = matchingDocs
      .map((d) => d.linkedMoodScore)
      .filter((s): s is number => s !== null);
    const avgMoodWhenMentioned =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null;

    const combinedText = matchingDocs.map((d) => d.text).join(" ");
    const emo = classifyEmotion(combinedText);

    let explanation = `Muncul ${item.count} kali dalam catatanmu belakangan ini.`;
    if (avgMoodWhenMentioned !== null && avgMoodWhenMentioned < 55) {
      explanation = `Saat topik "${item.term}" muncul, emosimu cenderung ke arah ${emo.dominantEmotionId.toLowerCase()} (rata-rata mood ${avgMoodWhenMentioned}/100).`;
    } else if (avgMoodWhenMentioned !== null && avgMoodWhenMentioned >= 65) {
      explanation = `Topik "${item.term}" sering hadir di hari-hari yang lebih tenang atau positif (${avgMoodWhenMentioned}/100).`;
    } else {
      explanation = `Sering muncul bersama nuansa ${emo.dominantEmotionId.toLowerCase()} (${item.count}x disebut).`;
    }

    return {
      topic: item.term,
      mentions: item.count,
      avgMoodWhenMentioned,
      dominantEmotion: emo.dominantEmotionId,
      explanation,
    };
  });

  // ── 8. Gentle Headline Insight ──────────────────────────────────────────────
  let headlineInsight =
    "Catat suasana hati dan jurnalmu beberapa hari lagi agar MindMate bisa memetakan ritme emosimu dengan lebih hangat.";

  if (sortedMoods.length >= 3) {
    const parts: string[] = [];
    if (worstDayOfWeek && worstTimeOfDay) {
      const topNegativeTrigger = triggers.find(
        (t) => t.avgMoodWhenMentioned !== null && t.avgMoodWhenMentioned < 55
      );
      if (topNegativeTrigger) {
        parts.push(
          `Energi emosimu cenderung lebih rentan di hari ${worstDayOfWeek.name} (${worstTimeOfDay.label}), terutama ketika topik "${topNegativeTrigger.topic}" sedang ramai.`
        );
      } else {
        parts.push(
          `Hari ${worstDayOfWeek.name} (${worstTimeOfDay.label}) cenderung menjadi momen paling menantang bagimu (rata-rata ${worstDayOfWeek.avg}/100).`
        );
      }
    }
    if (trendDirection === "improving") {
      parts.push(`Kabar baiknya, tren 2 minggu terakhirmu perlahan menanjak (+${trendSlopePerWeek} poin/minggu).`);
    } else if (trendDirection === "dipping") {
      parts.push(`Belakangan ini suasana hatimu sedikit melandai — tidak apa-apa untuk mengambil jeda lebih lembut minggu ini.`);
    } else if (bestDayOfWeek) {
      parts.push(`Sementara hari ${bestDayOfWeek.name} biasanya menjadi titik paling stabil dan nyaman bagimu.`);
    }
    if (parts.length > 0) headlineInsight = parts.join(" ");
  }

  return {
    totalMoodEntries: sortedMoods.length,
    thisWeekAvg,
    lastWeekAvg,
    trendSlopePerWeek,
    trendDirection,
    volatility,
    dailySeries: dailySeries.slice(-21),
    forecast3Days,
    anomalies: anomalies.slice(-3),
    dayOfWeekProfile,
    worstDayOfWeek,
    bestDayOfWeek,
    worstTimeOfDay,
    bestTimeOfDay,
    helpfulActivities,
    emotionBreakdown: emotionBreakdown.filter((e) => e.percentage > 0),
    triggers,
    headlineInsight,
    generatedAt: new Date(),
  };
}
