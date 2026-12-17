import type {
  CopingRecommendation,
  CrisisAssessment,
  EmotionClassification,
} from "./features";

export interface ChatMessageML {
  emotion?: EmotionClassification;
  crisis?: CrisisAssessment;
  copingRecommendation?: CopingRecommendation | null;
  recalledMemories?: {
    summary: string;
    helpfulTechniques: string[];
    similarity: number;
  }[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  metadata?: {
    technique?: string;
    goal?: string;
    progress?: any;
    ml?: ChatMessageML;
    analysis?: {
      emotionalState: string;
      emotionalStateId?: string;
      themes: string[];
      riskLevel: number;
      riskTier?: string;
      recommendedApproach: string;
      progressIndicators: string[];
    };
  };
}

export interface ChatSession {
  sessionId: string;
  id?: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiResponse {
  message: string;
  response?: string;
  analysis?: {
    emotionalState: string;
    emotionalStateId?: string;
    themes: string[];
    riskLevel: number;
    riskTier?: string;
    recommendedApproach: string;
    progressIndicators: string[];
  };
  ml?: ChatMessageML;
  metadata?: ChatMessage["metadata"];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

const getAuthHeaders = () => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return {
    "Content-Type": "application/json",
    Authorization: token ? `Bearer ${token}` : "",
  };
};

export const createChatSession = async (): Promise<string> => {
  const response = await fetch(`${API_BASE}/chat/sessions`, {
    method: "POST",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || error.message || "Failed to create chat session");
  }

  const data = await response.json();
  return data.sessionId;
};

export const sendChatMessage = async (
  sessionId: string,
  message: string
): Promise<ApiResponse> => {
  const response = await fetch(
    `${API_BASE}/chat/sessions/${sessionId}/messages`,
    {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({ message }),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || error.message || "Failed to send message");
  }

  return response.json();
};

export const getChatHistory = async (
  sessionId: string
): Promise<ChatMessage[]> => {
  const response = await fetch(
    `${API_BASE}/chat/sessions/${sessionId}/history`,
    {
      headers: getAuthHeaders(),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || error.message || "Failed to fetch chat history");
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Invalid chat history format");
  }

  return data.map((msg: any) => ({
    ...msg,
    timestamp: new Date(msg.timestamp),
  }));
};

export const getAllChatSessions = async (): Promise<ChatSession[]> => {
  const response = await fetch(`${API_BASE}/chat/sessions`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || error.message || "Failed to fetch chat sessions");
  }
  const data = await response.json();
  return data.map((session: any) => ({
    ...session,
    sessionId: session.sessionId || session.id,
    createdAt: new Date(session.createdAt || session.startTime),
    updatedAt: new Date(session.updatedAt || session.startTime),
    messages: (session.messages || []).map((msg: any) => ({
      ...msg,
      timestamp: new Date(msg.timestamp),
    })),
  }));
};

export const deleteChatSession = async (sessionId: string): Promise<void> => {
  const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || "Failed to delete chat session");
  }
};
