// Conversation Memory & Semantic RAG Retrieval
// Maintains summarized session memories and helpful coping moments using sparse
// TF-IDF + char n-gram + theme/emotion hybrid vectors stored in PostgreSQL.
// Retrieves top-K relevant past memories via cosine similarity + recency decay
// so Gemini remembers what actually helped the user before, without dumping raw history.

import { buildTextVector, cosineSimilarity, normalizeVector, SparseVector } from "./textUtils";
import { classifyEmotion, EmotionLabel } from "./emotionClassifier";

export interface StoredMemory {
  id: string;
  userId: string;
  sessionId: string | null;
  memoryType: "session_summary" | "helpful_moment" | "coping_win";
  summary: string;
  helpfulTechniques: string[];
  keyThemes: string[];
  dominantEmotion: string;
  embedding: SparseVector;
  importance: number;
  createdAt: Date;
}

export interface RetrievedMemory {
  id: string;
  summary: string;
  helpfulTechniques: string[];
  keyThemes: string[];
  dominantEmotion: string;
  similarity: number;
  createdAt: Date;
}

const HELPFUL_CUE_PATTERNS: RegExp[] = [
  /\b(terima\s+kasih|makasih|makasi|thank\s+you|thanks|membantu|lebih\s+tenang|lebih\s+lega|lebih\s+baik|feel\s+better|that\s+helped|worked\s+well|lumayan\s+tenang|jadi\s+lega)\b/i,
];

const TECHNIQUE_KEYWORDS: Record<string, string[]> = {
  "Napas Kotak (Box Breathing)": ["napas", "breathing", "tarik napas", "4-4-4", "pernapasan"],
  "Grounding 5-4-3-2-1": ["grounding", "5-4-3-2-1", "panca indra", "lihat", "sentuh"],
  "Reframing CBT": ["reframe", "reframing", "pikiran otomatis", "sudut pandang", "cbt", "bukti"],
  "Jurnal Refleksi": ["jurnal", "journal", "menulis", "tulis perasaan", "refleksi"],
  "Welas Asih Diri": ["self-compassion", "welas asih", "maafkan diri", "ramah pada diri"],
  "Jeda & Istirahat": ["istirahat", "tidur", "break", "jeda", "relaksasi", "meditasi"],
};

export function extractMentionedTechniques(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const [tech, keywords] of Object.entries(TECHNIQUE_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      found.push(tech);
    }
  }
  return found;
}

export function buildMemoryEmbedding(params: {
  text: string;
  themes?: string[];
  dominantEmotion?: string;
  techniques?: string[];
}): SparseVector {
  const base = buildTextVector(params.text);
  const combined: SparseVector = { ...base };

  for (const theme of params.themes ?? []) {
    combined[`theme:${theme.toLowerCase()}`] = 0.85;
  }
  if (params.dominantEmotion && params.dominantEmotion !== "neutral") {
    combined[`emo:${params.dominantEmotion}`] = 0.7;
  }
  for (const tech of params.techniques ?? []) {
    combined[`tech:${tech.toLowerCase()}`] = 0.65;
  }

  return normalizeVector(combined);
}

/**
 * Retrieve top-K semantically relevant past memories using cosine similarity
 * combined with mild exponential recency decay & memory importance.
 */
export function retrieveRelevantMemories(params: {
  queryText: string;
  queryThemes: string[];
  queryEmotion: EmotionLabel;
  memories: StoredMemory[];
  currentSessionId?: string;
  topK?: number;
  minScore?: number;
}): RetrievedMemory[] {
  const {
    queryText,
    queryThemes,
    queryEmotion,
    memories,
    currentSessionId,
    topK = 3,
    minScore = 0.14,
  } = params;

  if (memories.length === 0) return [];

  const queryVec = buildMemoryEmbedding({
    text: queryText,
    themes: queryThemes,
    dominantEmotion: queryEmotion,
  });

  const nowMs = Date.now();

  const scored = memories
    // Prefer cross-session memories so we don't just echo the immediate turn
    .filter((m) => !currentSessionId || m.sessionId !== currentSessionId)
    .map((m) => {
      const sim = cosineSimilarity(queryVec, m.embedding || {});
      const ageDays = Math.max(0, (nowMs - new Date(m.createdAt).getTime()) / 86400000);
      const recencyFactor = Math.exp(-ageDays / 45); // gentle 45-day half-life
      const copingWinBoost = m.memoryType === "coping_win" ? 0.12 : 0;
      const finalScore = sim * 0.78 + recencyFactor * 0.12 + (m.importance || 0.5) * 0.1 + copingWinBoost;

      return {
        memory: m,
        similarity: Number(sim.toFixed(3)),
        finalScore,
      };
    })
    .filter((x) => x.similarity >= minScore)
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, topK);

  return scored.map(({ memory, similarity }) => ({
    id: memory.id,
    summary: memory.summary,
    helpfulTechniques: memory.helpfulTechniques,
    keyThemes: memory.keyThemes,
    dominantEmotion: memory.dominantEmotion,
    similarity,
    createdAt: memory.createdAt,
  }));
}

/**
 * Extractive summarizer for a session exchange (zero LLM cost, deterministic fallback).
 * Detects whether the user expressed relief/gratitude after a coping technique and builds
 * a concise memory entry ready to store in PostgreSQL.
 */
export function buildExtractiveMemoryCandidate(params: {
  messages: { role: "user" | "assistant"; content: string }[];
  latestUserMessage: string;
  latestAssistantResponse: string;
}): {
  shouldPersist: boolean;
  memoryType: "session_summary" | "helpful_moment" | "coping_win";
  summary: string;
  helpfulTechniques: string[];
  keyThemes: string[];
  dominantEmotion: EmotionLabel;
  importance: number;
  embedding: SparseVector;
} {
  const { messages, latestUserMessage, latestAssistantResponse } = params;

  const userSaidHelpful = HELPFUL_CUE_PATTERNS.some((rx) => rx.test(latestUserMessage));
  const recentWindow = [
    ...messages.slice(-6),
    { role: "user" as const, content: latestUserMessage },
    { role: "assistant" as const, content: latestAssistantResponse },
  ];

  const userText = recentWindow
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ");
  const assistantText = recentWindow
    .filter((m) => m.role === "assistant")
    .map((m) => m.content)
    .join(" ");

  const emo = classifyEmotion(userText);
  const techniques = extractMentionedTechniques(assistantText + " " + userText);
  const userTurnCount = recentWindow.filter((m) => m.role === "user").length;

  // Persist if: (a) user signaled a coping win / relief, OR (b) every 4th user message as a compact session summary
  const shouldPersist = userSaidHelpful || (userTurnCount >= 3 && userTurnCount % 3 === 0);

  if (!shouldPersist) {
    return {
      shouldPersist: false,
      memoryType: "session_summary",
      summary: "",
      helpfulTechniques: [],
      keyThemes: [],
      dominantEmotion: emo.dominantEmotion,
      importance: 0,
      embedding: {},
    };
  }

  const snippet = latestUserMessage.trim().slice(0, 140);
  const themeLabel = emo.detectedThemes.length > 0 ? emo.detectedThemes.join(", ") : "refleksi diri";

  const memoryType =
    userSaidHelpful && techniques.length > 0
      ? "coping_win"
      : userSaidHelpful
      ? "helpful_moment"
      : "session_summary";

  const summary =
    memoryType === "coping_win"
      ? `Pengguna merasa lebih terbantu dengan ${techniques.join(", ")} saat menghadapi ${themeLabel} (${emo.dominantEmotionId.toLowerCase()}).`
      : memoryType === "helpful_moment"
      ? `Momen positif saat membahas ${themeLabel}: "${snippet}".`
      : `Sesi membahas ${themeLabel} dengan nuansa dominan ${emo.dominantEmotionId.toLowerCase()}${techniques.length > 0 ? `; teknik yang dibahas: ${techniques.join(", ")}` : ""}.`;

  const importance = memoryType === "coping_win" ? 0.9 : memoryType === "helpful_moment" ? 0.75 : 0.55;

  const embedding = buildMemoryEmbedding({
    text: `${summary} ${userText.slice(-300)}`,
    themes: emo.detectedThemes,
    dominantEmotion: emo.dominantEmotion,
    techniques,
  });

  return {
    shouldPersist: true,
    memoryType,
    summary,
    helpfulTechniques: techniques,
    keyThemes: emo.detectedThemes,
    dominantEmotion: emo.dominantEmotion,
    importance,
    embedding,
  };
}
