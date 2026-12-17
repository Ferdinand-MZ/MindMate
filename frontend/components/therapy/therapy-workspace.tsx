"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import {
  Send,
  Loader2,
  Plus,
  MessageSquare,
  MessageCircle,
  Trash2,
  PanelLeftClose,
  PanelLeft,
  Mic,
  MicOff,
  Compass,
  Bookmark,
  ThumbsUp,
  Check,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  createChatSession,
  sendChatMessage,
  getChatHistory,
  getAllChatSessions,
  deleteChatSession,
  type ChatMessage,
  type ChatSession,
} from "@/lib/api/chat";
import { submitCopingFeedback } from "@/lib/api/features";
import { MindMateLogo } from "@/components/ui/MindMateLogo";
import { SafetySupportCard } from "@/components/safety/safety-support-card";
import { TactileIcon } from "@/components/ui/tactile-icon";

const SUGGESTED_STARTERS = [
  "Aku merasa agak cemas belakangan ini dan butuh tempat bercerita.",
  "Kepalaku penuh karena tugas dan ekspektasi, boleh bantu urai pelan-pelan?",
  "Belakangan tidurku kurang nyenyak, ada cara lembut untuk menenangkan pikiran?",
  "Aku hanya ingin refleksi singkat tentang hariku hari ini.",
];

interface TherapyWorkspaceProps {
  /** Existing session UUID from /therapy/[sessionId], or null when on /therapy index */
  initialSessionId?: string | null;
}

export function TherapyWorkspace({ initialSessionId = null }: TherapyWorkspaceProps) {
  const router = useRouter();

  // Treat "new" or empty string as no active session yet — NEVER auto-create on mount!
  const normalizedInitial =
    initialSessionId && initialSessionId !== "new" ? initialSessionId : null;

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [message, setMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(Boolean(normalizedInitial));
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(normalizedInitial);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [thankedExerciseIds, setThankedExerciseIds] = useState<Set<string>>(
    new Set()
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const sessionIdRef = useRef<string | null>(sessionId);
  // Idempotent guard prevents duplicate POST /chat/sessions from double-clicks or StrictMode
  const createInFlightRef = useRef<Promise<string> | null>(null);
  // Tracks sessions just created by the user sending their first message so effect skips redundant refetch
  const skipNextFetchIdRef = useRef<string | null>(null);

  sessionIdRef.current = sessionId;

  useEffect(() => {
    setMounted(true);
    const handleResize = () => {
      setIsSidebarOpen(window.innerWidth >= 1024);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Sync prop changes when navigating between /therapy and /therapy/[sessionId]
  useEffect(() => {
    const next =
      initialSessionId && initialSessionId !== "new" ? initialSessionId : null;
    setSessionId(next);
  }, [initialSessionId]);

  // Optional Web Speech API voice-to-text
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = "id-ID";
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setMessage((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setIsRecording(false);
    };
    rec.onerror = () => setIsRecording(false);
    rec.onend = () => setIsRecording(false);
    recognitionRef.current = rec;
  }, []);

  // Load existing sessions list ONLY (pure GET, never creates a session)
  useEffect(() => {
    let cancelled = false;
    setIsLoadingSessions(true);
    getAllChatSessions()
      .then((all) => {
        if (!cancelled) setSessions(all);
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSessions(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load history ONLY when an existing sessionId is selected
  useEffect(() => {
    let cancelled = false;

    if (!sessionId) {
      setMessages([]);
      setIsLoadingHistory(false);
      return;
    }

    if (skipNextFetchIdRef.current === sessionId) {
      skipNextFetchIdRef.current = null;
      setIsLoadingHistory(false);
      return;
    }

    const loadHistory = async () => {
      try {
        setIsLoadingHistory(true);
        const history = await getChatHistory(sessionId);
        if (cancelled) return;
        setMessages(
          Array.isArray(history)
            ? history.map((m) => ({ ...m, timestamp: new Date(m.timestamp) }))
            : []
        );
      } catch {
        if (!cancelled) {
          setMessages([
            {
              role: "assistant",
              content:
                "Maaf, aku mengalami sedikit kendala saat memuat riwayat obrolan ini. Kamu bisa memilih sesi lain atau mulai obrolan baru.",
              timestamp: new Date(),
            },
          ]);
        }
      } finally {
        if (!cancelled) setIsLoadingHistory(false);
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // Handle initial message handed off from MoodForm (only for an already-created session)
  useEffect(() => {
    if (!sessionId || isLoadingHistory) return;
    const key = `mindmate_initial_message_${sessionId}`;
    const pending = localStorage.getItem(key);
    if (pending) {
      localStorage.removeItem(key);
      sendText(pending);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, isLoadingHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  /**
   * Idempotent helper that creates a new chat session ONLY when explicitly triggered
   * by user action ("Mulai Obrolan Baru" button or sending their first message).
   */
  const ensureSessionExplicitly = async (
    navigateImmediately = false
  ): Promise<string> => {
    if (createInFlightRef.current) {
      return createInFlightRef.current;
    }

    setIsCreatingSession(true);
    const promise = createChatSession()
      .then((newId) => {
        const now = new Date();
        const optimisticSession: ChatSession = {
          sessionId: newId,
          messages: [],
          createdAt: now,
          updatedAt: now,
        };
        setSessions((prev) =>
          prev.some((s) => s.sessionId === newId)
            ? prev
            : [optimisticSession, ...prev]
        );
        skipNextFetchIdRef.current = newId;
        sessionIdRef.current = newId;
        setSessionId(newId);

        if (navigateImmediately) {
          router.push(`/therapy/${newId}`);
        } else if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/therapy/${newId}`);
        }
        return newId;
      })
      .finally(() => {
        createInFlightRef.current = null;
        setIsCreatingSession(false);
      });

    createInFlightRef.current = promise;
    return promise;
  };

  const handleStartNewSessionButton = async () => {
    if (isCreatingSession || isTyping) return;
    setMessages([]);
    try {
      await ensureSessionExplicitly(true);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    } catch {
      // keep UI calm
    }
  };

  const sendText = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isTyping) return;

    setMessage("");
    setIsTyping(true);

    const userMsg: ChatMessage = {
      role: "user",
      content: clean,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      // Create a session lazily on first sent message if user hasn't selected one yet
      let activeId = sessionIdRef.current;
      if (!activeId) {
        activeId = await ensureSessionExplicitly(false);
      }

      const aiRes = await sendChatMessage(activeId, clean);
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content:
          aiRes.response ||
          aiRes.message ||
          "Terima kasih sudah berbagi. Boleh ceritakan sedikit lagi yang kamu rasakan?",
        timestamp: new Date(),
        metadata: {
          ...aiRes.metadata,
          analysis: aiRes.analysis ?? aiRes.metadata?.analysis,
          ml: aiRes.ml ?? aiRes.metadata?.ml,
        },
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setSessions((prev) =>
        prev.map((s) =>
          s.sessionId === activeId
            ? {
                ...s,
                messages:
                  s.messages.length > 0
                    ? [...s.messages, userMsg, assistantMsg]
                    : [userMsg, assistantMsg],
                updatedAt: new Date(),
              }
            : s
        )
      );
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Koneksiku sedang sedikit melambat, tapi aku masih di sini. Coba kirim ulang pesanmu dalam beberapa detik ya.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendText(message);
  };

  const handleDeleteSession = async (idToDelete: string) => {
    try {
      await deleteChatSession(idToDelete);
      setSessions((prev) => prev.filter((s) => s.sessionId !== idToDelete));
      if (idToDelete === sessionId) {
        setSessionId(null);
        setMessages([]);
        router.push("/therapy");
      }
    } catch {
      // ignore
    }
  };

  const handleSelectSession = (targetId: string) => {
    if (targetId === sessionId) return;
    setSessionId(targetId);
    router.push(`/therapy/${targetId}`);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  const handleToggleRecording = () => {
    if (!recognitionRef.current) return;
    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      setIsRecording(true);
      recognitionRef.current.start();
    }
  };

  const handleHelpfulCoping = async (exerciseId: string, emotion?: string) => {
    setThankedExerciseIds((prev) => new Set([...prev, exerciseId]));
    try {
      await submitCopingFeedback({
        exerciseId,
        emotionContext: emotion,
        helpful: true,
      });
    } catch {
      // ignore
    }
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-background pt-16">
      {/* Mobile Sidebar Backdrop */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px] z-30 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Calm Session History Sidebar */}
      <aside
        className={cn(
          "fixed top-16 bottom-0 left-0 w-72 bg-card border-r border-border/80 z-40 transition-transform duration-200 flex flex-col",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="p-4 border-b border-border/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">
              Riwayat Obrolan
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleStartNewSessionButton}
              disabled={isCreatingSession || isTyping}
              className="rounded-full h-8 px-3 text-xs"
            >
              {isCreatingSession ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
              ) : (
                <Plus className="w-3.5 h-3.5 mr-1" />
              )}
              Baru
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setIsSidebarOpen(false)}
              className="h-8 w-8 lg:hidden"
              aria-label="Tutup sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1 p-3">
          <div className="space-y-1.5">
            {isLoadingSessions ? (
              <div className="space-y-2 p-1">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-2xl bg-muted/60 animate-pulse"
                  />
                ))}
              </div>
            ) : sessions.length === 0 ? (
              <div className="text-center py-10 px-4 text-xs text-muted-foreground space-y-2.5">
                <div className="flex justify-center">
                  <TactileIcon icon={MessageSquare} tone="teal" size="md" />
                </div>
                <p className="leading-relaxed">
                  Belum ada riwayat obrolan. Mulai percakapan pertamamu kapan saja kamu siap.
                </p>
              </div>
            ) : (
              sessions.map((s) => {
                const active = s.sessionId === sessionId;
                return (
                  <div
                    key={s.sessionId}
                    onClick={() => handleSelectSession(s.sessionId)}
                    className={cn(
                      "group flex items-center justify-between gap-2 px-3.5 py-3 rounded-2xl cursor-pointer transition-all border",
                      active
                        ? "bg-secondary/80 border-primary/20 text-primary"
                        : "bg-transparent border-transparent hover:bg-background text-foreground"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">
                        {s.messages?.[0]?.content?.slice(0, 32) || "Sesi Obrolan"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(s.updatedAt || s.createdAt).toLocaleDateString(
                          "id-ID",
                          { day: "numeric", month: "short" }
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSession(s.sessionId);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-all"
                      title="Hapus sesi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </aside>

      {/* Main Chat Workspace */}
      <div
        className={cn(
          "transition-all duration-200 flex flex-col min-h-[calc(100vh-4rem)]",
          isSidebarOpen ? "lg:pl-72" : "lg:pl-0"
        )}
      >
        {/* Subtle Chat Subheader */}
        <div className="sticky top-16 z-20 bg-background/90 backdrop-blur-md border-b border-border/60 px-4 sm:px-6 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {!isSidebarOpen && (
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => setIsSidebarOpen(true)}
                aria-label="Buka riwayat sesi"
              >
                <PanelLeft className="w-4 h-4" />
              </Button>
            )}
            <MindMateLogo variant="icon" size={28} />
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">
                MindMate
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight">
                {sessionId
                  ? "Mendengarkan dengan tenang · Pribadi"
                  : "Pilih riwayat di samping atau mulai obrolan baru"}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleStartNewSessionButton}
            disabled={isCreatingSession || isTyping}
            className="rounded-full text-xs"
          >
            {isCreatingSession ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
            ) : (
              <Plus className="w-3.5 h-3.5 mr-1" />
            )}
            Mulai Obrolan Baru
          </Button>
        </div>

        {/* Messages Feed or Calm Empty / Session Selection State */}
        <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 pt-6 pb-36">
          {isLoadingHistory ? (
            <div className="space-y-4 py-10">
              <div className="h-20 w-3/4 rounded-3xl bg-card border border-border animate-pulse" />
              <div className="h-16 w-2/3 ml-auto rounded-3xl bg-secondary/60 animate-pulse" />
              <div className="h-24 w-4/5 rounded-3xl bg-card border border-border animate-pulse" />
            </div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="py-8 sm:py-14 space-y-8 text-center"
            >
              <div className="space-y-3 max-w-md mx-auto">
                <div className="flex justify-center">
                  <MindMateLogo variant="icon" size={52} />
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Hai, aku siap mendengarkan
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {sessions.length > 0 && !sessionId
                    ? "Lanjutkan percakapan dari daftar riwayat di samping, atau mulai obrolan baru dengan mengetik pesan di bawah."
                    : "Ceritakan apa pun yang sedang ada di pikiranmu. Tidak perlu rapi, tidak ada penilaian—kita bisa melangkah pelan bersama."}
                </p>

                {!sessionId && (
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                    <Button
                      onClick={handleStartNewSessionButton}
                      disabled={isCreatingSession}
                      className="rounded-full px-6"
                    >
                      {isCreatingSession ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                      ) : (
                        <Plus className="w-4 h-4 mr-1.5" />
                      )}
                      Mulai Obrolan Baru
                    </Button>
                    {sessions.length > 0 && (
                      <Button
                        variant="outline"
                        onClick={() => handleSelectSession(sessions[0].sessionId)}
                        className="rounded-full px-5"
                      >
                        Lanjutkan Sesi Terakhir
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {SUGGESTED_STARTERS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendText(prompt)}
                    className="rounded-2xl bg-card border border-border/80 p-4 text-sm text-foreground/90 hover:border-primary/35 hover:shadow-sm transition-all leading-relaxed"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="space-y-5">
              <AnimatePresence initial={false}>
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const ml = msg.metadata?.ml;
                  const emotion = ml?.emotion;
                  const crisis = ml?.crisis;
                  const coping = ml?.copingRecommendation;
                  const recalled = ml?.recalledMemories;

                  return (
                    <motion.div
                      key={`${msg.timestamp.toISOString()}-${idx}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-3"
                    >
                      {!isUser && crisis?.shouldShowSafetyCard && (
                        <SafetySupportCard assessment={crisis} compact />
                      )}

                      <div
                        className={cn(
                          "flex gap-3",
                          isUser ? "justify-end" : "justify-start"
                        )}
                      >
                        {!isUser && (
                          <div className="shrink-0 mt-1">
                            <MindMateLogo variant="icon" size={28} />
                          </div>
                        )}

                        <div
                          className={cn(
                            "max-w-[85%] sm:max-w-[78%] rounded-3xl px-5 py-3.5 text-sm leading-relaxed",
                            isUser
                              ? "bg-primary text-primary-foreground rounded-br-md shadow-sm"
                              : "bg-card border border-border/80 text-foreground rounded-bl-md shadow-sm"
                          )}
                        >
                          {!isUser &&
                            (emotion?.dominantEmotionId ||
                              (recalled && recalled.length > 0)) && (
                              <div className="flex flex-wrap items-center gap-1.5 mb-2.5 pb-2 border-b border-border/60">
                                {emotion?.dominantEmotionId && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-primary">
                                    Nuansa: {emotion.dominantEmotionId}
                                  </span>
                                )}
                                {recalled && recalled.length > 0 && (
                                  <span
                                    title={recalled[0].summary}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-background border border-border text-muted-foreground"
                                  >
                                    <Bookmark className="w-3 h-3 text-indigo-600 dark:text-indigo-300" />
                                    Mengingat sesi lalu
                                  </span>
                                )}
                              </div>
                            )}

                          <div
                            className={cn(
                              "prose prose-sm max-w-none leading-relaxed",
                              isUser
                                ? "prose-invert text-primary-foreground"
                                : "dark:prose-invert text-foreground"
                            )}
                          >
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>

                          {!isUser && coping && (
                            <div className="mt-3.5 pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-start gap-2">
                                <Compass className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-xs font-semibold text-foreground">
                                    Saran lembut: {coping.exercise.title} (
                                    {coping.exercise.durationMinutes} mnt)
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {coping.reason}
                                  </p>
                                </div>
                              </div>
                              {thankedExerciseIds.has(coping.exercise.id) ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary bg-secondary px-2.5 py-1 rounded-full shrink-0">
                                  <Check className="w-3 h-3" /> Dicatat
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleHelpfulCoping(
                                      coping.exercise.id,
                                      emotion?.dominantEmotion
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium px-3 py-1 rounded-full bg-secondary hover:bg-accent text-primary transition-colors shrink-0"
                                >
                                  <ThumbsUp className="w-3 h-3" />
                                  Cocok untukku
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-3"
                >
                  <div className="shrink-0 mt-1">
                    <MindMateLogo variant="icon" size={28} />
                  </div>
                  <div className="bg-card border border-border/80 rounded-3xl rounded-bl-md px-5 py-3.5 shadow-sm flex items-center gap-2.5">
                    <span className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-primary/50 animate-breathe" />
                      <span
                        className="w-2 h-2 rounded-full bg-primary/70 animate-breathe"
                        style={{ animationDelay: "0.4s" }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-primary animate-breathe"
                        style={{ animationDelay: "0.8s" }}
                      />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      MindMate sedang mendengarkan...
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} className="h-2" />
            </div>
          )}
        </div>

        {/* Calm Floating Composer */}
        <div
          className={cn(
            "fixed bottom-0 right-0 z-20 bg-background/95 backdrop-blur-md border-t border-border/70 px-4 py-3.5 transition-all duration-200",
            isSidebarOpen ? "left-0 lg:left-72" : "left-0"
          )}
        >
          <form
            onSubmit={handleSubmit}
            className="max-w-3xl mx-auto flex items-end gap-2 bg-card border border-border rounded-3xl p-2 pl-4 shadow-sm focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary/40 transition-all"
          >
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan apa yang sedang kamu rasakan..."
              rows={1}
              disabled={isTyping}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              onInput={(e) => {
                const t = e.target as HTMLTextAreaElement;
                t.style.height = "auto";
                t.style.height = `${Math.min(t.scrollHeight, 160)}px`;
              }}
              className="flex-1 resize-none bg-transparent py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none max-h-40"
            />
            <Button
              type="button"
              size="icon"
              variant={isRecording ? "destructive" : "ghost"}
              onClick={handleToggleRecording}
              disabled={isTyping}
              className="shrink-0"
              title={isRecording ? "Hentikan rekaman" : "Bicara lewat mikrofon"}
            >
              {isRecording ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
            <Button
              type="submit"
              size="icon"
              disabled={isTyping || !message.trim()}
              className="shrink-0"
              aria-label="Kirim pesan"
            >
              {isTyping ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
