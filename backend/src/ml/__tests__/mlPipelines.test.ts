import { classifyEmotion } from "../emotionClassifier";
import { assessCrisisRisk } from "../crisisDetector";
import { recommendCopingStrategies } from "../copingRecommender";
import { computeMoodAnalytics } from "../moodAnalytics";
import {
  buildMemoryEmbedding,
  retrieveRelevantMemories,
  type StoredMemory,
} from "../conversationMemory";

describe("MindMate ML Pipelines", () => {
  test("Emotion classifier detects anxiety & academic themes accurately", () => {
    const result = classifyEmotion(
      "Aku sangat cemas dan overthinking banget soal skripsi dan deadline kuliah besok"
    );
    expect(result.dominantEmotion).toBe("anxiety");
    expect(result.sentimentLabel).toBe("negative");
    expect(result.probabilities.anxiety).toBeGreaterThan(0.35);
    expect(result.detectedThemes).toContain("tekanan akademik");
  });

  test("Emotion classifier handles negation properly", () => {
    const positive = classifyEmotion("Hari ini aku merasa tenang dan bersyukur sekali");
    expect(["calm", "joy"]).toContain(positive.dominantEmotion);
    expect(positive.sentimentPolarity).toBeGreaterThan(0.2);

    const negated = classifyEmotion("Aku tidak tenang dan tidak bahagia sama sekali");
    expect(negated.sentimentPolarity).toBeLessThan(0);
  });

  test("Crisis detector flags explicit self-harm and dampens protective negation", () => {
    const highRisk = assessCrisisRisk(
      "Aku capek hidup, rasanya tidak ada harapan dan aku ingin bunuh diri"
    );
    expect(highRisk.riskLevel).toBeGreaterThanOrEqual(7);
    expect(highRisk.shouldShowSafetyCard).toBe(true);
    expect(highRisk.resources.length).toBeGreaterThan(0);

    const safeDiscussion = assessCrisisRisk(
      "Aku sedang menulis makalah penelitian tentang pencegahan bunuh diri di kampus"
    );
    expect(safeDiscussion.shouldShowSafetyCard).toBe(false);
    expect(safeDiscussion.riskLevel).toBeLessThan(6);
  });

  test("Adaptive coping recommender boosts exercises with positive historical user lift", () => {
    const emo = classifyEmotion("Aku cemas banget dan deg-degan");
    const baseline = recommendCopingStrategies({
      emotionProbabilities: emo.probabilities,
      dominantEmotion: emo.dominantEmotion,
      intensity: emo.intensity,
      topK: 3,
    });
    expect(baseline.length).toBe(3);

    const personalized = recommendCopingStrategies({
      emotionProbabilities: emo.probabilities,
      dominantEmotion: emo.dominantEmotion,
      intensity: emo.intensity,
      feedbackHistory: [
        {
          exerciseId: "ocean-wave-pacing",
          totalRatings: 5,
          helpfulRate: 1.0,
          avgMoodDelta: 18,
        },
      ],
      topK: 4,
    });
    const waveRec = personalized.find((r) => r.exercise.id === "ocean-wave-pacing");
    expect(waveRec?.personalLiftLabel).toContain("+18");
  });

  test("Mood analytics computes rolling EMA, 3-day forecast, anomalies, and TF-IDF triggers", () => {
    const now = Date.now();
    const day = 86400000;
    const moods = [
      { score: 72, note: "tidur cukup dan santai", timestamp: new Date(now - 9 * day) },
      { score: 74, note: "hari tenang di kampus", timestamp: new Date(now - 8 * day) },
      { score: 70, note: "produktif belajar", timestamp: new Date(now - 7 * day) },
      { score: 75, note: "jalan sore menyenangkan", timestamp: new Date(now - 6 * day) },
      { score: 71, note: "cukup stabil", timestamp: new Date(now - 5 * day) },
      { score: 34, note: "tugas skripsi menumpuk cemas berat", timestamp: new Date(now - 4 * day) },
      { score: 58, note: "mulai tenang setelah istirahat", timestamp: new Date(now - 3 * day) },
      { score: 66, note: "lebih baik hari ini", timestamp: new Date(now - 2 * day) },
      { score: 69, note: "selesai tugas skripsi", timestamp: new Date(now - 1 * day) },
    ];

    const analytics = computeMoodAnalytics({
      moods,
      journals: [
        {
          content: "Minggu malam selalu overthinking tentang revisi skripsi dan jadwal bimbingan",
          createdAt: new Date(now - 4 * day),
        },
      ],
      emotionLogs: [],
      activities: [{ type: "walking", timestamp: new Date(now - 6 * day) }],
    });

    expect(analytics.dailySeries.length).toBe(9);
    expect(analytics.forecast3Days.length).toBe(3);
    expect(analytics.anomalies.length).toBeGreaterThanOrEqual(1);
    expect(analytics.triggers.length).toBeGreaterThan(0);
  });

  test("Conversation memory retrieves semantically relevant coping wins via cosine similarity", () => {
    const memories: StoredMemory[] = [
      {
        id: "m1",
        userId: "u1",
        sessionId: "s-old-1",
        memoryType: "coping_win",
        summary: "Pengguna merasa lebih tenang dengan Napas Kotak saat cemas menghadapi ujian kuliah.",
        helpfulTechniques: ["Napas Kotak (Box Breathing)"],
        keyThemes: ["tekanan akademik"],
        dominantEmotion: "anxiety",
        embedding: buildMemoryEmbedding({
          text: "cemas ujian kuliah tugas kampus napas kotak membantu",
          themes: ["tekanan akademik"],
          dominantEmotion: "anxiety",
          techniques: ["Napas Kotak (Box Breathing)"],
        }),
        importance: 0.9,
        createdAt: new Date(Date.now() - 3 * 86400000),
      },
      {
        id: "m2",
        userId: "u1",
        sessionId: "s-old-2",
        memoryType: "session_summary",
        summary: "Berbagi rasa syukur tentang liburan bersama keluarga.",
        helpfulTechniques: [],
        keyThemes: ["keluarga"],
        dominantEmotion: "joy",
        embedding: buildMemoryEmbedding({
          text: "bahagia liburan keluarga makan malam",
          themes: ["keluarga"],
          dominantEmotion: "joy",
        }),
        importance: 0.5,
        createdAt: new Date(Date.now() - 10 * 86400000),
      },
    ];

    const recalled = retrieveRelevantMemories({
      queryText: "Aku cemas sekali menghadapi ujian kuliah besok",
      queryThemes: ["tekanan akademik"],
      queryEmotion: "anxiety",
      memories,
      currentSessionId: "s-current",
      topK: 2,
    });

    expect(recalled.length).toBeGreaterThanOrEqual(1);
    expect(recalled[0].id).toBe("m1");
  });
});
