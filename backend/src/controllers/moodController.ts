import { Request, Response, NextFunction } from "express";
import {
  createMood as createMoodRow,
  getMoodHistory as getMoodHistoryRows,
  getMoodsInRange,
} from "../models/Mood";
import { logger } from "../utils/logger";
import { sendMoodUpdateEvent } from "../utils/inngestEvents";
import { classifyEmotion, EmotionLabel } from "../ml/emotionClassifier";
import { assessCrisisRisk } from "../ml/crisisDetector";
import { logEmotionEvent } from "../models/MlStore";

function inferEmotionFromScore(score: number): {
  dominantEmotion: EmotionLabel;
  probabilities: Record<EmotionLabel, number>;
  sentimentPolarity: number;
  intensity: number;
} {
  if (score >= 80) {
    return {
      dominantEmotion: "joy",
      probabilities: { joy: 0.62, calm: 0.24, neutral: 0.08, sadness: 0.01, anxiety: 0.02, anger: 0.01, exhaustion: 0.02 },
      sentimentPolarity: 0.78,
      intensity: 0.72,
    };
  }
  if (score >= 60) {
    return {
      dominantEmotion: "calm",
      probabilities: { calm: 0.56, joy: 0.24, neutral: 0.12, exhaustion: 0.03, anxiety: 0.03, sadness: 0.01, anger: 0.01 },
      sentimentPolarity: 0.45,
      intensity: 0.5,
    };
  }
  if (score >= 40) {
    return {
      dominantEmotion: "neutral",
      probabilities: { neutral: 0.44, calm: 0.18, exhaustion: 0.16, anxiety: 0.12, sadness: 0.06, joy: 0.02, anger: 0.02 },
      sentimentPolarity: -0.05,
      intensity: 0.35,
    };
  }
  if (score >= 22) {
    return {
      dominantEmotion: "anxiety",
      probabilities: { anxiety: 0.38, exhaustion: 0.28, sadness: 0.22, anger: 0.05, neutral: 0.04, calm: 0.02, joy: 0.01 },
      sentimentPolarity: -0.48,
      intensity: 0.65,
    };
  }
  return {
    dominantEmotion: "sadness",
    probabilities: { sadness: 0.48, exhaustion: 0.24, anxiety: 0.18, anger: 0.05, neutral: 0.03, calm: 0.01, joy: 0.01 },
    sentimentPolarity: -0.72,
    intensity: 0.8,
  };
}

// Create a new mood entry
export const createMood = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { score, note, context, activities } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    if (typeof score !== "number" || score < 0 || score > 100) {
      return res
        .status(400)
        .json({ message: "Score must be a number between 0 and 100" });
    }

    const mood = await createMoodRow({ userId, score, note, context, activities });
    logger.info(`Mood entry created for user ${userId}`);

    // Run real-time ML emotion + crisis classification if note present, else infer from score
    const noteText = typeof note === "string" ? note.trim() : "";
    const textEmotion = noteText ? classifyEmotion(noteText) : null;
    const scoreEmotion = inferEmotionFromScore(score);
    const crisis = noteText ? assessCrisisRisk(noteText, textEmotion ?? undefined) : null;

    logEmotionEvent({
      userId,
      source: "mood",
      sourceId: mood.id,
      dominantEmotion: textEmotion?.dominantEmotion ?? scoreEmotion.dominantEmotion,
      sentimentPolarity: textEmotion?.sentimentPolarity ?? scoreEmotion.sentimentPolarity,
      intensity: textEmotion?.intensity ?? scoreEmotion.intensity,
      riskLevel: crisis?.riskLevel ?? (score < 20 ? 3 : 0),
      probabilities: textEmotion?.probabilities ?? scoreEmotion.probabilities,
      triggers: textEmotion?.detectedThemes ?? [],
    }).catch(() => {});

    await sendMoodUpdateEvent({
      userId,
      mood: score,
      note,
      context,
      activities,
      timestamp: mood.timestamp,
    }).catch((e) => logger.warn("Inngest mood event failed:", e));

    res.status(201).json({
      success: true,
      data: mood,
      ml: {
        emotion: textEmotion ?? scoreEmotion,
        crisis,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get mood history for a user (last 30 entries by default)
export const getMoodHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const limit = parseInt(req.query.limit as string, 10) || 30;
    const moods = await getMoodHistoryRows(userId, Math.min(limit, 100));
    res.json({ success: true, data: moods });
  } catch (error) {
    next(error);
  }
};

// Get today's mood entries
export const getTodayMoods = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const moods = await getMoodsInRange(userId, startOfDay, endOfDay);
    res.json({ success: true, data: moods });
  } catch (error) {
    next(error);
  }
};
