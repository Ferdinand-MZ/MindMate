import { Request, Response, NextFunction } from "express";
import { classifyEmotion, EMOTION_LABELS, EmotionLabel } from "../ml/emotionClassifier";
import { assessCrisisRisk } from "../ml/crisisDetector";
import {
  COPING_CATALOG,
  getTimeBucket,
  recommendCopingStrategies,
} from "../ml/copingRecommender";
import { computeMoodAnalytics } from "../ml/moodAnalytics";
import {
  getRecentEmotionLogs,
  getUserCopingFeedbackSummary,
  listUserMemories,
  recordCopingFeedback,
} from "../models/MlStore";
import { getMoodsSince } from "../models/Mood";
import { getJournalsInRange } from "../models/Journal";
import { getActivitiesSince } from "../models/Activity";

// GET /api/ml/insights
export const getMlInsights = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const days = Math.min(90, Math.max(7, parseInt(req.query.days as string, 10) || 28));
    const now = new Date();
    const since = new Date(now);
    since.setDate(now.getDate() - days);

    const [moods, journals, emotionLogs, activities] = await Promise.all([
      getMoodsSince(userId, since),
      getJournalsInRange(userId, since, now),
      getRecentEmotionLogs(userId, days),
      getActivitiesSince(userId, since),
    ]);

    const analytics = computeMoodAnalytics({
      moods,
      journals,
      emotionLogs,
      activities,
    });

    res.json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};

// GET /api/ml/recommendations?emotion=anxiety&topK=4
export const getCopingRecommendations = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const requestedEmotion = req.query.emotion as EmotionLabel | undefined;
    const topK = Math.min(6, Math.max(1, parseInt(req.query.topK as string, 10) || 3));

    const [feedbackHistory, recentEmotions] = await Promise.all([
      getUserCopingFeedbackSummary(userId),
      getRecentEmotionLogs(userId, 7),
    ]);

    let dominantEmotion: EmotionLabel = "neutral";
    let emotionProbabilities: Record<EmotionLabel, number> = {
      joy: 0.1,
      calm: 0.2,
      sadness: 0.1,
      anxiety: 0.15,
      anger: 0.05,
      exhaustion: 0.15,
      neutral: 0.25,
    };
    let intensity = 0.55;

    if (requestedEmotion && EMOTION_LABELS.includes(requestedEmotion)) {
      dominantEmotion = requestedEmotion;
      emotionProbabilities = EMOTION_LABELS.reduce((acc, label) => {
        acc[label] = label === requestedEmotion ? 0.72 : 0.046;
        return acc;
      }, {} as Record<EmotionLabel, number>);
      intensity = requestedEmotion === "calm" || requestedEmotion === "joy" ? 0.45 : 0.72;
    } else if (recentEmotions.length > 0) {
      const latest = recentEmotions[0];
      dominantEmotion = (
        EMOTION_LABELS.includes(latest.dominantEmotion as EmotionLabel)
          ? latest.dominantEmotion
          : "neutral"
      ) as EmotionLabel;
      const probs = { ...emotionProbabilities };
      for (const lbl of EMOTION_LABELS) {
        if (typeof latest.probabilities?.[lbl] === "number") {
          probs[lbl] = latest.probabilities[lbl];
        }
      }
      emotionProbabilities = probs;
    }

    const recommendations = recommendCopingStrategies({
      emotionProbabilities,
      dominantEmotion,
      intensity,
      feedbackHistory,
      topK,
    });

    res.json({
      success: true,
      data: {
        context: {
          dominantEmotion,
          timeBucket: getTimeBucket(),
          feedbackCount: feedbackHistory.reduce((s, f) => s + f.totalRatings, 0),
        },
        recommendations,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/ml/recommendations/feedback
export const submitCopingFeedback = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { exerciseId, emotionContext, helpful, moodBefore, moodAfter } = req.body;
    if (!exerciseId || !COPING_CATALOG.some((e) => e.id === exerciseId)) {
      return res.status(400).json({ message: "Invalid exerciseId" });
    }

    const saved = await recordCopingFeedback({
      userId,
      exerciseId,
      emotionContext: typeof emotionContext === "string" ? emotionContext : undefined,
      timeBucket: getTimeBucket(),
      helpful: helpful !== false,
      moodBefore: typeof moodBefore === "number" ? moodBefore : undefined,
      moodAfter: typeof moodAfter === "number" ? moodAfter : undefined,
    });

    res.status(201).json({
      success: true,
      data: saved ?? { recorded: true },
      message: "Terima kasih! MindMate akan mengingat latihan yang paling cocok untukmu.",
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/ml/memories
export const getConversationMemories = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const memories = await listUserMemories(userId, 12);
    res.json({
      success: true,
      data: memories.map((m) => ({
        id: m.id,
        memoryType: m.memoryType,
        summary: m.summary,
        helpfulTechniques: m.helpfulTechniques,
        keyThemes: m.keyThemes,
        dominantEmotion: m.dominantEmotion,
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/ml/analyze-text
export const analyzeTextEndpoint = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ message: "text is required" });
    }
    const emotion = classifyEmotion(text);
    const crisis = assessCrisisRisk(text, emotion);
    res.json({ success: true, data: { emotion, crisis } });
  } catch (error) {
    next(error);
  }
};
