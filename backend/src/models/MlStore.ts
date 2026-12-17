// PostgreSQL persistence layer for MindMate's ML tables:
// - emotion_logs
// - coping_feedback
// - conversation_memories
// All writes/reads fail gracefully if schema migration hasn't been applied yet
// so core features experience zero regressions.

import { pool } from "../utils/db";
import { logger } from "../utils/logger";
import { EmotionLabel } from "../ml/emotionClassifier";
import { UserExerciseFeedbackSummary } from "../ml/copingRecommender";
import { StoredMemory } from "../ml/conversationMemory";
import { SparseVector } from "../ml/textUtils";

export async function logEmotionEvent(params: {
  userId: string;
  source: "chat" | "journal" | "mood";
  sourceId?: string;
  dominantEmotion: EmotionLabel;
  sentimentPolarity: number;
  intensity: number;
  riskLevel: number;
  probabilities: Record<EmotionLabel, number>;
  triggers?: string[];
}): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO emotion_logs
         (user_id, source, source_id, dominant_emotion, sentiment_polarity, intensity, risk_level, probabilities, triggers)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        params.userId,
        params.source,
        params.sourceId ?? null,
        params.dominantEmotion,
        params.sentimentPolarity,
        params.intensity,
        params.riskLevel,
        JSON.stringify(params.probabilities),
        params.triggers ?? [],
      ]
    );
  } catch (err) {
    logger.warn("logEmotionEvent skipped (ensure db:migrate was run):", err);
  }
}

export async function getRecentEmotionLogs(userId: string, days = 28) {
  try {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const { rows } = await pool.query(
      `SELECT dominant_emotion, probabilities, sentiment_polarity, triggers, created_at
       FROM emotion_logs
       WHERE user_id = $1 AND created_at >= $2
       ORDER BY created_at DESC
       LIMIT 200`,
      [userId, since]
    );
    return rows.map((r: any) => ({
      dominantEmotion: r.dominant_emotion as string,
      probabilities: (r.probabilities || {}) as Record<string, number>,
      sentimentPolarity: Number(r.sentiment_polarity ?? 0),
      triggers: (r.triggers || []) as string[],
      createdAt: new Date(r.created_at),
    }));
  } catch (err) {
    logger.warn("getRecentEmotionLogs fallback to empty:", err);
    return [];
  }
}

export async function recordCopingFeedback(params: {
  userId: string;
  exerciseId: string;
  emotionContext?: string;
  timeBucket?: string;
  helpful: boolean;
  moodBefore?: number;
  moodAfter?: number;
}): Promise<{ id: string; moodDelta: number | null } | null> {
  try {
    const moodDelta =
      typeof params.moodBefore === "number" && typeof params.moodAfter === "number"
        ? params.moodAfter - params.moodBefore
        : null;

    const { rows } = await pool.query(
      `INSERT INTO coping_feedback
         (user_id, exercise_id, emotion_context, time_bucket, helpful, mood_before, mood_after, mood_delta)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, mood_delta`,
      [
        params.userId,
        params.exerciseId,
        params.emotionContext ?? null,
        params.timeBucket ?? null,
        params.helpful,
        params.moodBefore ?? null,
        params.moodAfter ?? null,
        moodDelta,
      ]
    );
    return { id: rows[0].id, moodDelta: rows[0].mood_delta };
  } catch (err) {
    logger.warn("recordCopingFeedback failed:", err);
    return null;
  }
}

export async function getUserCopingFeedbackSummary(
  userId: string
): Promise<UserExerciseFeedbackSummary[]> {
  try {
    const { rows } = await pool.query(
      `SELECT
         exercise_id,
         COUNT(*)::int AS total_ratings,
         AVG(CASE WHEN helpful THEN 1.0 ELSE 0.0 END)::float AS helpful_rate,
         AVG(mood_delta)::float AS avg_mood_delta
       FROM coping_feedback
       WHERE user_id = $1
       GROUP BY exercise_id`,
      [userId]
    );
    return rows.map((r: any) => ({
      exerciseId: r.exercise_id,
      totalRatings: r.total_ratings,
      helpfulRate: Number(r.helpful_rate ?? 0.5),
      avgMoodDelta: r.avg_mood_delta !== null ? Number(r.avg_mood_delta) : null,
    }));
  } catch (err) {
    logger.warn("getUserCopingFeedbackSummary fallback to empty:", err);
    return [];
  }
}

export async function saveConversationMemory(params: {
  userId: string;
  sessionId: string;
  memoryType: "session_summary" | "helpful_moment" | "coping_win";
  summary: string;
  helpfulTechniques: string[];
  keyThemes: string[];
  dominantEmotion: string;
  embedding: SparseVector;
  importance: number;
}): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO conversation_memories
         (user_id, session_id, memory_type, summary, helpful_techniques, key_themes, dominant_emotion, embedding, importance)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        params.userId,
        params.sessionId,
        params.memoryType,
        params.summary,
        params.helpfulTechniques,
        params.keyThemes,
        params.dominantEmotion,
        JSON.stringify(params.embedding),
        params.importance,
      ]
    );
  } catch (err) {
    logger.warn("saveConversationMemory skipped:", err);
  }
}

export async function listUserMemories(
  userId: string,
  limit = 40
): Promise<StoredMemory[]> {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM conversation_memories
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      sessionId: r.session_id,
      memoryType: r.memory_type,
      summary: r.summary,
      helpfulTechniques: r.helpful_techniques || [],
      keyThemes: r.key_themes || [],
      dominantEmotion: r.dominant_emotion || "neutral",
      embedding: (r.embedding || {}) as SparseVector,
      importance: Number(r.importance ?? 0.5),
      createdAt: new Date(r.created_at),
    }));
  } catch (err) {
    logger.warn("listUserMemories fallback to empty:", err);
    return [];
  }
}
