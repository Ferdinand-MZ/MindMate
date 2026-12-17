import { Request, Response, NextFunction } from "express";
import {
  createJournal,
  findTodayJournal,
  findJournalByIdAndUser,
  updateJournalContent,
  updateJournalAnalysis,
  getJournalHistory as getJournalHistoryRows,
} from "../models/Journal";
import { getMoodsSince } from "../models/Mood";
import {
  listRecentChatSessionsByUser,
  getThemesForSessions,
} from "../models/ChatSession";
import { GoogleGenAI } from "@google/genai";
import { logger } from "../utils/logger";
import { env } from "../config/env";
import { classifyEmotion, EmotionLabel } from "../ml/emotionClassifier";
import { assessCrisisRisk } from "../ml/crisisDetector";
import { logEmotionEvent } from "../models/MlStore";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });

async function geminiGenerate(prompt: string): Promise<string> {
  const result = await genAI.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });
  return result.text?.trim() ?? "";
}

const EMOTION_EMOJI: Record<EmotionLabel, string> = {
  joy: "🌿",
  calm: "🍃",
  sadness: "🌧️",
  anxiety: "🌊",
  anger: "🔥",
  exhaustion: "🌙",
  neutral: "☁️",
};

const FALLBACK_PROMPTS: Record<string, string[]> = {
  struggling: [
    "Jika hari ini terasa berat, hal kecil apa yang membuatmu tetap bertahan sampai sore ini?",
    "Seandainya perasaanmu saat ini bisa bercerita tanpa dihakimi, kalimat pertama apa yang ingin ia sampaikan?",
  ],
  mixed: [
    "Ceritakan satu momen kecil minggu ini yang ternyata berjalan sedikit lebih tenang dari dugaanmu.",
    "Hal apa yang paling banyak menyita energimu hari ini, dan bagian mana yang bisa kamu lepaskan sejenak?",
  ],
  positive: [
    "Hal sederhana apa yang kamu lakukan untuk dirimu sendiri belakangan ini dan ingin kamu jaga terus?",
    "Momen kecil mana hari ini yang diam-diam membuat hatimu terasa lebih hangat?",
  ],
  neutral: [
    "Apa yang paling sering melintas di pikiranmu hari ini, dan bagaimana tubuhmu merasakannya?",
    "Tuliskan tiga kata yang menggambarkan harimu sejauh ini, lalu ceritakan salah satunya.",
  ],
};

// ─── Generate a daily AI journal prompt ──────────────────────────────────────
export const getDailyPrompt = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentMoods = (await getMoodsSince(userId, sevenDaysAgo)).slice(0, 10);
    const recentSessions = await listRecentChatSessionsByUser(userId, 3);
    const uniqueThemes = [
      ...new Set(await getThemesForSessions(recentSessions.map((s) => s.id))),
    ].slice(0, 5);

    const avgMood =
      recentMoods.length > 0
        ? recentMoods.reduce((sum, m) => sum + m.score, 0) / recentMoods.length
        : null;

    const moodLabel =
      avgMood === null
        ? "neutral"
        : avgMood < 33
        ? "struggling"
        : avgMood < 66
        ? "mixed"
        : "positive";

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const existingToday = await findTodayJournal(userId, todayStart);

    if (existingToday) {
      return res.json({
        success: true,
        prompt: existingToday.prompt,
        journalId: existingToday.id,
        hasEntry: !!existingToday.content,
        isExisting: true,
      });
    }

    const aiPrompt = `You are MindMate, a warm, empathetic mental health companion for teenagers and college students.

Generate ONE thoughtful, gentle journal prompt for today based on this context:
- User's average mood this week: ${moodLabel} (score: ${avgMood?.toFixed(0) ?? "unknown"}/100)
- Recent themes in their conversations: ${uniqueThemes.length > 0 ? uniqueThemes.join(", ") : "general wellbeing"}

Rules:
- Warm, non-threatening, human, and introspective
- Keep it to 1-2 sentences maximum
- Write in natural Bahasa Indonesia
- Output ONLY the prompt itself (no quotes, no intro)`;

    let prompt = "";
    try {
      prompt = await geminiGenerate(aiPrompt);
    } catch (err) {
      logger.warn("Daily journal prompt Gemini fallback:", err);
      const pool = FALLBACK_PROMPTS[moodLabel] || FALLBACK_PROMPTS.neutral;
      prompt = pool[new Date().getDate() % pool.length];
    }

    const journal = await createJournal({
      userId,
      prompt,
      themes: uniqueThemes,
      aiPromptContext: moodLabel,
    });

    res.json({
      success: true,
      prompt,
      journalId: journal.id,
      hasEntry: false,
      isExisting: false,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Save journal entry content (runs real-time ML emotion & risk scoring) ───
export const saveJournalEntry = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { journalId, content } = req.body;
    if (!content?.trim()) {
      return res.status(400).json({ message: "Content is required" });
    }

    const journal = await findJournalByIdAndUser(journalId, userId);
    if (!journal) {
      return res.status(404).json({ message: "Journal entry not found" });
    }

    const cleanContent = content.trim();
    const updated = await updateJournalContent(journal.id, cleanContent);

    // Real-time ML classification on journal save
    const emotion = classifyEmotion(cleanContent);
    const crisis = assessCrisisRisk(cleanContent, emotion);

    logEmotionEvent({
      userId,
      source: "journal",
      sourceId: updated.id,
      dominantEmotion: emotion.dominantEmotion,
      sentimentPolarity: emotion.sentimentPolarity,
      intensity: emotion.intensity,
      riskLevel: crisis.riskLevel,
      probabilities: emotion.probabilities,
      triggers: emotion.detectedThemes,
    }).catch(() => {});

    res.json({
      success: true,
      data: updated,
      ml: { emotion, crisis },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get journal history ──────────────────────────────────────────────────────
export const getJournalHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const limit = parseInt(req.query.limit as string, 10) || 20;
    const journals = await getJournalHistoryRows(userId, Math.min(limit, 50));
    res.json({ success: true, data: journals });
  } catch (error) {
    next(error);
  }
};

// ─── Analyze journal entry with ML + Gemini reflection ────────────────────────
export const analyzeJournalEntry = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { journalId } = req.body;
    if (!journalId) {
      return res.status(400).json({ message: "journalId is required" });
    }

    const journal = await findJournalByIdAndUser(journalId, userId);
    if (!journal) {
      return res.status(404).json({ message: "Journal entry not found" });
    }

    if (!journal.content?.trim()) {
      return res
        .status(400)
        .json({ message: "Journal has no content to analyze" });
    }

    // Always compute fresh, structured ML telemetry
    const emotion = classifyEmotion(journal.content);
    const crisis = assessCrisisRisk(journal.content, emotion);

    // Return cached analysis enriched with ML fields if already generated
    if (journal.aiAnalysis) {
      return res.json({
        success: true,
        analysis: {
          ...journal.aiAnalysis,
          mlEmotion: (journal.aiAnalysis as any).mlEmotion ?? emotion,
          mlCrisis: (journal.aiAnalysis as any).mlCrisis ?? crisis,
        },
      });
    }

    const analysisPrompt = `You are MindMate, a warm, empathetic mental wellness companion for Indonesian teenagers and college students.

Analyze this journal entry using the pre-computed ML emotion signals and respond ONLY with a valid JSON object (no markdown fences, no extra text):

Journal prompt: "${journal.prompt}"
Journal entry: "${journal.content}"
ML Emotion Classifier: dominant=${emotion.dominantEmotionId} (${Math.round(
      emotion.probabilities[emotion.dominantEmotion] * 100
    )}%), sentimentPolarity=${emotion.sentimentPolarity}, themes=${
      emotion.detectedThemes.join(", ") || "refleksi diri"
    }, riskTier=${crisis.riskTier}

Respond with this exact JSON structure:
{
  "mood": "satu kata emosi dominan dalam bahasa Indonesia (misal: tenang, cemas, bersyukur, sedih, lelah)",
  "moodEmoji": "satu emoji yang lembut dan cocok dengan mood",
  "themes": ["tema1", "tema2"],
  "insight": "2-3 kalimat hangat dan empatik tentang apa yang terlihat dari tulisan ini — bukan ceramah, tapi cerminan yang menenangkan",
  "affirmation": "satu kalimat afirmasi singkat yang personal dan tulus"
}`;

    let analysis: any = null;
    try {
      const raw = await geminiGenerate(analysisPrompt);
      const cleaned = raw.replace(/```json|```/g, "").trim();
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        analysis = JSON.parse(match[0]);
      }
    } catch (err) {
      logger.warn("Journal Gemini analysis failed, falling back to ML analysis:", err);
    }

    // Graceful ML-only fallback if Gemini is rate-limited or unreachable
    if (!analysis) {
      analysis = {
        mood: emotion.dominantEmotionId.toLowerCase(),
        moodEmoji: EMOTION_EMOJI[emotion.dominantEmotion],
        themes:
          emotion.detectedThemes.length > 0
            ? emotion.detectedThemes
            : ["refleksi diri"],
        insight: `Dari tulisanmu, terasa nuansa ${emotion.dominantEmotionId.toLowerCase()} yang cukup kuat. Meluangkan waktu untuk menuliskan isi kepala seperti ini adalah langkah kecil yang sangat berarti untuk memahami dirimu sendiri.`,
        affirmation:
          "Perasaanmu valid, dan kamu berhak melangkah dengan ritme yang lembut hari ini.",
      };
    }

    const enrichedAnalysis = {
      ...analysis,
      mlEmotion: emotion,
      mlCrisis: crisis,
    };

    await updateJournalAnalysis(journal.id, enrichedAnalysis);
    res.json({ success: true, analysis: enrichedAnalysis });
  } catch (error) {
    next(error);
  }
};
