const getToken = () =>
  typeof window !== "undefined" ? localStorage.getItem("token") : null;

const authHeaders = () => {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// ─── Shared ML Types ──────────────────────────────────────────────────────────
export type EmotionLabel =
  | "joy"
  | "calm"
  | "sadness"
  | "anxiety"
  | "anger"
  | "exhaustion"
  | "neutral";

export interface EmotionClassification {
  dominantEmotion: EmotionLabel;
  dominantEmotionId: string;
  probabilities: Record<EmotionLabel, number>;
  sentimentPolarity: number;
  sentimentLabel: "positive" | "neutral" | "negative";
  intensity: number;
  confidence: number;
  detectedThemes: string[];
  topSignals: string[];
}

export interface SafetyResource {
  name: string;
  contact: string;
  description: string;
  availability: string;
}

export interface CrisisAssessment {
  riskLevel: number;
  riskTier: "none" | "low" | "moderate" | "high" | "critical";
  confidence: number;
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

export interface CopingRecommendation {
  exercise: {
    id: string;
    title: string;
    category: "breathing" | "grounding" | "cbt" | "journaling" | "mindfulness" | "movement";
    durationMinutes: number;
    summary: string;
    steps: string[];
    interactiveTool?: "breathing" | "grounding" | "garden" | "forest" | "waves" | "journal";
  };
  matchScore: number;
  reason: string;
  personalLiftLabel: string | null;
  components: {
    emotionMatch: number;
    timeMatch: number;
    personalBoost: number;
  };
}

export interface FullMoodAnalytics {
  totalMoodEntries: number;
  thisWeekAvg: number | null;
  lastWeekAvg: number | null;
  trendSlopePerWeek: number;
  trendDirection: "improving" | "steady" | "dipping";
  volatility: number;
  dailySeries: {
    date: string;
    label: string;
    score: number;
    sma7: number;
    ema7: number;
    isAnomaly: boolean;
    zScore: number;
  }[];
  forecast3Days: {
    date: string;
    label: string;
    predictedScore: number;
    low: number;
    high: number;
  }[];
  anomalies: {
    date: string;
    label: string;
    score: number;
    baseline: number;
    drop: number;
    severity: "mild" | "notable";
    message: string;
  }[];
  dayOfWeekProfile: {
    day: number;
    name: string;
    shortName: string;
    avg: number | null;
    count: number;
  }[];
  worstDayOfWeek: { day: number; name: string; avg: number; count: number } | null;
  bestDayOfWeek: { day: number; name: string; avg: number; count: number } | null;
  worstTimeOfDay: { hour: number; label: string; avg: number } | null;
  bestTimeOfDay: { hour: number; label: string; avg: number } | null;
  helpfulActivities: string[];
  emotionBreakdown: { emotion: EmotionLabel; label: string; percentage: number }[];
  triggers: {
    topic: string;
    mentions: number;
    avgMoodWhenMentioned: number | null;
    dominantEmotion: string;
    explanation: string;
  }[];
  headlineInsight: string;
  summary?: string;
  generatedAt: string;
}

export interface ConversationMemoryItem {
  id: string;
  memoryType: "session_summary" | "helpful_moment" | "coping_win";
  summary: string;
  helpfulTechniques: string[];
  keyThemes: string[];
  dominantEmotion: string;
  createdAt: string;
}

// ─── Journal ──────────────────────────────────────────────────────────────────
export async function getDailyPrompt() {
  const res = await fetch("/api/journal/prompt", { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to get prompt");
  return res.json();
}

export async function saveJournalEntry(journalId: string, content: string) {
  const res = await fetch("/api/journal/entry", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ journalId, content }),
  });
  if (!res.ok) throw new Error("Failed to save entry");
  return res.json();
}

export async function getJournalHistory(params?: { limit?: number }) {
  const qs = params?.limit ? `?limit=${params.limit}` : "";
  const res = await fetch(`/api/journal/history${qs}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch journal history");
  return res.json();
}

export async function analyzeJournalEntry(journalId: string) {
  const res = await fetch("/api/journal/analyze", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ journalId }),
  });
  if (!res.ok) throw new Error("Failed to analyze journal entry");
  return res.json();
}

// ─── Community Board ──────────────────────────────────────────────────────────
export async function getCommunityPosts(page = 1) {
  const res = await fetch(`/api/community/posts?page=${page}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch posts");
  return res.json();
}

export async function createCommunityPost(content: string) {
  const res = await fetch("/api/community/posts", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const err = await res.json();
    if (err.blocked && err.crisis) {
      const crisisErr: any = new Error(err.message || "Content blocked");
      crisisErr.isCrisis = true;
      crisisErr.assessment = err.assessment;
      throw crisisErr;
    }
    throw new Error(err.message || "Failed to create post");
  }
  return res.json();
}

export async function reactToPost(
  postId: string,
  reaction: "heart" | "hug" | "strength" | "peace" | "sparkle"
) {
  const res = await fetch(`/api/community/posts/${postId}/react`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ reaction }),
  });
  if (!res.ok) throw new Error("Failed to react");
  return res.json();
}

export async function deleteCommunityPost(postId: string) {
  const res = await fetch(`/api/community/posts/${postId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to delete post");
  return res.json();
}

// ─── Streak ───────────────────────────────────────────────────────────────────
export async function getStreak() {
  const res = await fetch("/api/streak", { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch streak");
  return res.json();
}

export async function recordCheckIn() {
  const res = await fetch("/api/streak/checkin", {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to record check-in");
  return res.json();
}

// ─── Mood Patterns & ML Insights ──────────────────────────────────────────────
export async function getWeeklyMoodPattern(refresh = false) {
  const qs = refresh ? "?refresh=true" : "";
  const res = await fetch(`/api/mood-patterns/weekly${qs}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch mood patterns");
  return res.json();
}

export async function getMlInsights(days = 28): Promise<{
  success: boolean;
  data: FullMoodAnalytics;
}> {
  const res = await fetch(`/api/ml/insights?days=${days}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch ML insights");
  return res.json();
}

export async function getCopingRecommendations(params?: {
  emotion?: EmotionLabel;
  topK?: number;
}): Promise<{
  success: boolean;
  data: {
    context: {
      dominantEmotion: EmotionLabel;
      timeBucket: string;
      feedbackCount: number;
    };
    recommendations: CopingRecommendation[];
  };
}> {
  const search = new URLSearchParams();
  if (params?.emotion) search.set("emotion", params.emotion);
  if (params?.topK) search.set("topK", String(params.topK));
  const qs = search.toString();
  const res = await fetch(`/api/ml/recommendations${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch recommendations");
  return res.json();
}

export async function submitCopingFeedback(payload: {
  exerciseId: string;
  emotionContext?: string;
  helpful: boolean;
  moodBefore?: number;
  moodAfter?: number;
}) {
  const res = await fetch("/api/ml/recommendations/feedback", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to submit coping feedback");
  return res.json();
}

export async function getConversationMemories(): Promise<{
  success: boolean;
  data: ConversationMemoryItem[];
}> {
  const res = await fetch("/api/ml/memories", { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch conversation memories");
  return res.json();
}

// ─── Progress Report ──────────────────────────────────────────────────────────
export async function getProgressReport(month?: string) {
  const qs = month ? `?month=${month}` : "";
  const res = await fetch(`/api/progress${qs}`, { headers: authHeaders() });
  if (!res.ok) throw new Error("Failed to fetch progress report");
  return res.json();
}

// ─── Quick Mood Log ───────────────────────────────────────────────────────────
export async function logQuickMood(score: number, note?: string) {
  const res = await fetch("/api/mood", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ score, note }),
  });
  if (!res.ok) throw new Error("Failed to save mood");
  return res.json();
}
