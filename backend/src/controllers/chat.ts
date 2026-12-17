// src/controllers/chat.ts
import { Request, Response, NextFunction } from "express";
import {
  createChatSession as createChatSessionRow,
  findChatSessionByIdAndUser,
  listChatMessages,
  addChatMessage,
  listChatSessionsByUser,
  deleteChatSession as deleteChatSessionRow,
} from "../models/ChatSession";
import { findUserById } from "../models/User";
import { GoogleGenAI } from "@google/genai";
import { logger } from "../utils/logger";
import { inngest } from "../inngest/client";
import { InngestEvent } from "../types/inngest";
import axios from "axios";
import { env } from "../config/env";
import { classifyEmotion, EMOTION_LABELS } from "../ml/emotionClassifier";
import { assessCrisisRisk } from "../ml/crisisDetector";
import { recommendCopingStrategies } from "../ml/copingRecommender";
import {
  buildExtractiveMemoryCandidate,
  retrieveRelevantMemories,
} from "../ml/conversationMemory";
import {
  getUserCopingFeedbackSummary,
  listUserMemories,
  logEmotionEvent,
  saveConversationMemory,
} from "../models/MlStore";

const genAI = new GoogleGenAI({ apiKey: env.geminiApiKey });

// ─── Helper: call Gemini with exponential back-off on 429 ─────────────────────
async function geminiGenerate(
  prompt: string,
  retries = 2,
  delayMs = 1200
): Promise<string> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await genAI.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      return result.text?.trim() ?? "";
    } catch (err: any) {
      const isRateLimit =
        err?.message?.includes("429") ||
        err?.message?.includes("RATE_LIMIT_EXCEEDED");
      const isLastAttempt = attempt === retries;
      if (isRateLimit && !isLastAttempt) {
        logger.warn(
          `Gemini rate limit hit, retrying in ${delayMs}ms (attempt ${attempt + 1}/${retries})`
        );
        await new Promise((r) => setTimeout(r, delayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Gemini request failed after retries");
}

// ─── System prompt for teen/college MindMate therapy context ──────────────────
const SYSTEM_PROMPT = `You are MindMate, a compassionate, calm mental health companion designed for teenagers and college students.

Your role:
- Offer empathetic, grounded, non-judgmental support in a warm, human tone (never robotic or overly clinical)
- Use evidence-based CBT, DBT, and mindfulness techniques adapted gently to the user's emotional state
- Always validate the user's feelings first before offering gentle perspective or a small next step
- Adapt your tone, pacing, and coping suggestion directly to the real-time ML emotion signals, risk assessment, and recalled session memories provided below
- If recalled past memories mention a coping strategy that previously helped this user, weave it in naturally ("Sebelumnya teknik napas kotak sempat membantumu...") without sounding creepy
- ALWAYS respond in the same language the user writes in (Bahasa Indonesia or English)
- Keep responses concise (2-3 calm paragraphs max) and easy to read during stressful moments

Safety rules:
- If riskLevel >= 6: respond with extreme gentleness, care, and clarity. Do NOT panic or lecture. Acknowledge their pain, affirm they deserve human support right now, and remind them of Indonesia crisis support (Into The Light / SEJIWA 119 ext 8) or a trusted person nearby.
- Never give medical diagnoses or medication advice`;

function buildEmpatheticFallback(dominantEmotionId: string, isHighRisk: boolean): string {
  if (isHighRisk) {
    return "Aku mendengar betapa beratnya apa yang sedang kamu pikul sekarang, dan kamu tidak harus melewatinya sendirian. Meski koneksiku sedang sedikit melambat, keselamatanmu sangat berarti—coba tarik satu napas pelan dan hubungi seseorang yang kamu percaya atau layanan Into The Light di 119 ext 8 yang siap mendengarkan 24 jam.";
  }
  return `Terima kasih sudah mau berbagi tentang rasa ${dominantEmotionId.toLowerCase()} yang kamu alami sekarang. Koneksiku ke layanan AI sedang sedikit sibuk, tapi perasaanmu valid. Sambil menunggu sebentar, kamu bisa mencoba latihan napas singkat di kartu rekomendasi atau kirim pesanmu lagi dalam beberapa saat ya.`;
}

// ─── Create a new chat session ─────────────────────────────────────────────────
export const createChatSession = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(401)
        .json({ message: "Unauthorized - User not authenticated" });
    }
    const user = await findUserById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const session = await createChatSessionRow(userId);
    res.status(201).json({
      message: "Chat session created successfully",
      sessionId: session.id,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Send a message (ML-driven + RAG Memory + Gemini) ─────────────────────────
export const sendMessage = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { sessionId } = req.params;
    const { message } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    const session = await findChatSessionByIdAndUser(sessionId, userId);
    if (!session) {
      return res.status(404).json({ message: "Session not found" });
    }

    // ── 1. Real-Time ML Emotion & Multi-Signal Crisis Triage (<2ms) ──────────
    const emotion = classifyEmotion(message);
    const crisis = assessCrisisRisk(message, emotion);

    // ── 2. Fetch session context, RAG memories, coping feedback & weather ────
    const [priorMessages, storedMemories, feedbackHistory] = await Promise.all([
      listChatMessages(sessionId),
      listUserMemories(userId, 40),
      getUserCopingFeedbackSummary(userId),
    ]);

    const recalledMemories = retrieveRelevantMemories({
      queryText: message,
      queryThemes: emotion.detectedThemes,
      queryEmotion: emotion.dominantEmotion,
      memories: storedMemories,
      currentSessionId: sessionId,
      topK: 3,
    });

    const copingRecommendations = recommendCopingStrategies({
      emotionProbabilities: emotion.probabilities,
      dominantEmotion: emotion.dominantEmotion,
      intensity: emotion.intensity,
      feedbackHistory,
      topK: 2,
    });
    const topCoping = copingRecommendations[0] ?? null;

    // Non-blocking weather fetch (short timeout)
    let weatherContext = "";
    try {
      const apiKey = env.openWeatherMapApiKey;
      if (apiKey) {
        const city = "Jakarta";
        const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`;
        const weatherResponse = await axios.get(weatherUrl, { timeout: 2000 });
        const wd = weatherResponse.data;
        weatherContext = `Current weather in ${city}: ${wd.weather[0].description}, ${wd.main.temp}°C.`;
      }
    } catch {
      weatherContext = "";
    }

    // ── 3. Build structured analysis object (backwards-compatible) ───────────
    const recommendedApproach = topCoping
      ? `Validasi emosi (${emotion.dominantEmotionId}) + ${topCoping.exercise.title}`
      : `Validasi empatik (${emotion.dominantEmotionId})`;

    const analysis = {
      emotionalState: emotion.dominantEmotion,
      emotionalStateId: emotion.dominantEmotionId,
      themes: emotion.detectedThemes,
      riskLevel: crisis.riskLevel,
      riskTier: crisis.riskTier,
      recommendedApproach,
      progressIndicators:
        emotion.sentimentLabel === "positive"
          ? ["positive_emotional_shift"]
          : emotion.topSignals.slice(0, 3),
      weatherInfluence: weatherContext || "none",
    };

    // Fire-and-forget Inngest observability
    const event: InngestEvent = {
      name: "therapy/session.message",
      data: {
        message,
        history: priorMessages.slice(-6),
        memory: {
          userProfile: {
            emotionalState: [emotion.dominantEmotion],
            riskLevel: crisis.riskLevel,
            preferences: {},
          },
          sessionContext: {
            conversationThemes: emotion.detectedThemes,
            currentTechnique: topCoping?.exercise.title ?? null,
          },
        },
        goals: [],
        systemPrompt: SYSTEM_PROMPT,
      },
    };
    inngest.send(event).catch((e) => logger.warn("Inngest send failed:", e));

    // ── 4. Compact Context Window + Semantic RAG Memories ────────────────────
    // Send only the last 6 immediate turns + semantically retrieved long-term memories
    const immediateWindow = priorMessages
      .slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "MindMate"}: ${m.content}`)
      .join("\n");

    const topProbSummary = EMOTION_LABELS.map(
      (lbl) => `${lbl}:${Math.round(emotion.probabilities[lbl] * 100)}%`
    )
      .sort((a, b) => parseInt(b.split(":")[1], 10) - parseInt(a.split(":")[1], 10))
      .slice(0, 4)
      .join(", ");

    const ragMemoryBlock =
      recalledMemories.length > 0
        ? recalledMemories
            .map(
              (m, i) =>
                `${i + 1}. ${m.summary}${
                  m.helpfulTechniques.length
                    ? ` [Teknik yang membantu: ${m.helpfulTechniques.join(", ")}]`
                    : ""
                }`
            )
            .join("\n")
        : "(belum ada memori sesi sebelumnya yang relevan)";

    const copingPromptHint = topCoping
      ? `${topCoping.exercise.title} (${topCoping.exercise.durationMinutes} mnt) — ${topCoping.reason}`
      : "Dengarkan dengan penuh kehangatan";

    const responsePrompt = `${SYSTEM_PROMPT}

--- REAL-TIME ML TELEMETRY ---
- Dominant emotion: ${emotion.dominantEmotion} (${emotion.dominantEmotionId}) | Distribution: ${topProbSummary}
- Sentiment polarity: ${emotion.sentimentPolarity} (${emotion.sentimentLabel}) | Intensity: ${Math.round(emotion.intensity * 100)}%
- Detected themes: ${emotion.detectedThemes.join(", ") || "general reflection"}
- Safety triage: riskLevel=${crisis.riskLevel}/10 (${crisis.riskTier}, confidence=${crisis.confidence}) -> ${crisis.recommendedAction}
- Adaptive coping suggestion: ${copingPromptHint}
${weatherContext ? `- Ambient weather: ${weatherContext}` : ""}

--- RECALLED LONG-TERM MEMORIES (RAG) ---
${ragMemoryBlock}

--- RECENT TURNS IN THIS SESSION ---
${immediateWindow || "(new session)"}

User's latest message: "${message}"

Respond naturally and warmly as MindMate. Adapt your tone to the ML emotional context above. Keep it to 2-3 calm, readable paragraphs and end with one gentle, open question or invitation.`;

    let aiResponse = "";
    try {
      aiResponse = await geminiGenerate(responsePrompt);
    } catch (err: any) {
      logger.error("Gemini response generation failed, using calm ML fallback:", err);
      aiResponse = buildEmpatheticFallback(
        emotion.dominantEmotionId,
        crisis.shouldShowSafetyCard
      );
    }

    const mlPayload = {
      emotion,
      crisis,
      copingRecommendation:
        emotion.sentimentLabel === "negative" || emotion.intensity >= 0.45
          ? topCoping
          : null,
      recalledMemories: recalledMemories.map((m) => ({
        summary: m.summary,
        helpfulTechniques: m.helpfulTechniques,
        similarity: m.similarity,
      })),
    };

    const metadata = {
      analysis,
      technique: topCoping?.exercise.title,
      ml: mlPayload,
      progress: {
        emotionalState: emotion.dominantEmotion,
        riskLevel: crisis.riskLevel,
        weatherInfluence: weatherContext || "none",
      },
    };

    // ── 5. Persist messages, emotion log, and extractive RAG memory ──────────
    const savedUserMsg = await addChatMessage(sessionId, "user", message, {
      ml: { emotion, crisis } as any,
    });
    await addChatMessage(sessionId, "assistant", aiResponse, metadata as any);

    // Non-blocking ML telemetry & memory persistence
    logEmotionEvent({
      userId,
      source: "chat",
      sourceId: savedUserMsg.id,
      dominantEmotion: emotion.dominantEmotion,
      sentimentPolarity: emotion.sentimentPolarity,
      intensity: emotion.intensity,
      riskLevel: crisis.riskLevel,
      probabilities: emotion.probabilities,
      triggers: emotion.detectedThemes,
    }).catch(() => {});

    const memoryCandidate = buildExtractiveMemoryCandidate({
      messages: priorMessages.map((m) => ({ role: m.role, content: m.content })),
      latestUserMessage: message,
      latestAssistantResponse: aiResponse,
    });

    if (memoryCandidate.shouldPersist) {
      saveConversationMemory({
        userId,
        sessionId,
        memoryType: memoryCandidate.memoryType,
        summary: memoryCandidate.summary,
        helpfulTechniques: memoryCandidate.helpfulTechniques,
        keyThemes: memoryCandidate.keyThemes,
        dominantEmotion: memoryCandidate.dominantEmotion,
        embedding: memoryCandidate.embedding,
        importance: memoryCandidate.importance,
      }).catch(() => {});
    }

    res.json({
      response: aiResponse,
      message: aiResponse,
      analysis,
      ml: mlPayload,
      metadata,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get specific chat session ─────────────────────────────────────────────────
export const getChatSession = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const session = await findChatSessionByIdAndUser(sessionId, userId);
    if (!session) {
      return res.status(404).json({ error: "Chat session not found" });
    }
    const messages = await listChatMessages(sessionId);
    res.json({ ...session, messages });
  } catch (error) {
    next(error);
  }
};

// ─── Get chat history ──────────────────────────────────────────────────────────
export const getChatHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const session = await findChatSessionByIdAndUser(sessionId, userId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    const messages = await listChatMessages(sessionId);
    res.json(messages);
  } catch (error) {
    next(error);
  }
};

// ─── Get all sessions ──────────────────────────────────────────────────────────
export const getAllChatSessions = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const sessions = await listChatSessionsByUser(userId);
    return res.status(200).json(sessions);
  } catch (error) {
    next(error);
  }
};

// ─── Delete a session ──────────────────────────────────────────────────────────
export const deleteChatSession = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const session = await findChatSessionByIdAndUser(sessionId, userId);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    await deleteChatSessionRow(sessionId);
    res.status(200).json({ message: "Chat session deleted successfully" });
  } catch (error) {
    next(error);
  }
};
