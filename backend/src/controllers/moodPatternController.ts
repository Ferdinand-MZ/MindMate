import { Request, Response, NextFunction } from "express";
import { getMoodsSince } from "../models/Mood";
import { getActivitiesSince } from "../models/Activity";
import { getJournalsInRange } from "../models/Journal";
import { getRecentEmotionLogs } from "../models/MlStore";
import { computeMoodAnalytics } from "../ml/moodAnalytics";
import { logger } from "../utils/logger";
import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });

interface CacheEntry {
  data: object;
  cachedAt: number;
}
const PATTERN_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function setCache(key: string, data: object) {
  for (const [k, v] of PATTERN_CACHE) {
    if (Date.now() - v.cachedAt >= CACHE_TTL_MS) PATTERN_CACHE.delete(k);
  }
  PATTERN_CACHE.set(key, { data, cachedAt: Date.now() });
}

// GET /api/mood-patterns/weekly
export const getWeeklyMoodPattern = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const forceRefresh = req.query.refresh === "true";
    const cacheKey = userId;
    const cached = PATTERN_CACHE.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      logger.info(`Mood pattern cache hit for user ${cacheKey}`);
      return res.json({ success: true, data: cached.data, cached: true });
    }

    const now = new Date();
    const fourWeeksAgo = new Date(now);
    fourWeeksAgo.setDate(now.getDate() - 28);

    const [moods, activities, journals, emotionLogs] = await Promise.all([
      getMoodsSince(userId, fourWeeksAgo),
      getActivitiesSince(userId, fourWeeksAgo),
      getJournalsInRange(userId, fourWeeksAgo, now),
      getRecentEmotionLogs(userId, 28),
    ]);

    const analytics = computeMoodAnalytics({
      moods,
      journals,
      emotionLogs,
      activities,
    });

    let summary = analytics.headlineInsight;

    if (moods.length >= 3) {
      try {
        const topTriggersText =
          analytics.triggers.length > 0
            ? analytics.triggers.slice(0, 3).map((t) => t.topic).join(", ")
            : "belum ada topik dominan";

        const prompt = `Kamu adalah MindMate, teman kesehatan mental yang hangat, tenang, dan empatik.

Data analitik ML pengguna 4 minggu terakhir:
- Hari terberat: ${analytics.worstDayOfWeek ? `${analytics.worstDayOfWeek.name} (rata-rata ${analytics.worstDayOfWeek.avg}/100)` : "belum cukup data"}
- Hari terbaik: ${analytics.bestDayOfWeek ? `${analytics.bestDayOfWeek.name} (rata-rata ${analytics.bestDayOfWeek.avg}/100)` : "belum cukup data"}
- Waktu paling rentan: ${analytics.worstTimeOfDay ? `${analytics.worstTimeOfDay.label} (${analytics.worstTimeOfDay.avg}/100)` : "belum cukup data"}
- Tren mingguan: ${analytics.trendDirection} (${analytics.trendSlopePerWeek > 0 ? "+" : ""}${analytics.trendSlopePerWeek} poin/minggu)
- Topik/pemicu dari jurnal: ${topTriggersText}
- Aktivitas yang membantu: ${analytics.helpfulActivities.join(", ") || "belum tercatat"}
- Anomali penurunan mendadak: ${analytics.anomalies.length > 0 ? analytics.anomalies[0].message : "tidak ada"}

Tulis 2-3 kalimat refleksi yang sangat hangat, manusiawi, dan menenangkan dalam Bahasa Indonesia (tanpa nada klinis atau menggurui), sebutkan pola spesifik dan satu langkah kecil yang ramah untuk dicoba minggu ini.`;

        const result = await genAI.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
        });
        const generated = result.text?.trim();
        if (generated) summary = generated;
      } catch (err) {
        logger.warn("Mood pattern AI narrative fallback to ML headline:", err);
      }
    }

    const data = {
      summary,
      ...analytics,
    };

    setCache(cacheKey, data);
    res.json({ success: true, data, cached: false });
  } catch (error) {
    next(error);
  }
};
