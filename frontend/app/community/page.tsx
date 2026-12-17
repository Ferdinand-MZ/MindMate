"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Plus,
  Send,
  Loader2,
  Trash2,
  X,
  RefreshCw,
  Shield,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Container } from "@/components/ui/container";
import { useSession } from "@/lib/contexts/session-context";
import { TactileIcon } from "@/components/ui/tactile-icon";
import {
  getCommunityPosts,
  createCommunityPost,
  reactToPost,
  deleteCommunityPost,
} from "@/lib/api/features";

type ReactionType = "heart" | "hug" | "strength" | "peace" | "sparkle";

const REACTION_CONFIG: Record<ReactionType, { emoji: string; label: string }> = {
  heart: { emoji: "❤️", label: "Peduli" },
  hug: { emoji: "🤗", label: "Peluk" },
  strength: { emoji: "💪", label: "Kuat" },
  peace: { emoji: "🌿", label: "Tenang" },
  sparkle: { emoji: "✨", label: "Semangat" },
};

const AVATAR_TINTS = [
  "bg-[#D8F3DC] text-[#1B4332]",
  "bg-[#E9F5EC] text-[#2D6A4F]",
  "bg-[#E2ECE9] text-[#1B4332]",
  "bg-[#F0F4EF] text-[#2D6A4F]",
];

interface Post {
  id: string;
  content: string;
  reactions: Record<ReactionType, number>;
  createdAt: string;
  isOwner?: boolean;
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "kemarin" : `${days} hari lalu`;
}

function avatarTint(id: string) {
  const sum = id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return AVATAR_TINTS[sum % AVATAR_TINTS.length];
}

function PostCard({
  post,
  onReact,
  onDelete,
}: {
  post: Post;
  onReact: (id: string, r: ReactionType) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const [reacting, setReacting] = useState<ReactionType | null>(null);
  const [localReactions, setLocalReactions] = useState({ ...post.reactions });
  const [reactedWith, setReactedWith] = useState<Set<ReactionType>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleReact = async (r: ReactionType) => {
    if (reacting || reactedWith.has(r)) return;
    setReacting(r);
    setLocalReactions((prev) => ({ ...prev, [r]: (prev[r] || 0) + 1 }));
    setReactedWith((prev) => new Set([...prev, r]));
    try {
      await onReact(post.id, r);
    } catch {
      setLocalReactions({ ...post.reactions });
      setReactedWith((prev) => {
        const n = new Set(prev);
        n.delete(r);
        return n;
      });
    } finally {
      setReacting(null);
    }
  };

  const total = Object.values(localReactions).reduce((a, b) => a + b, 0);

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      layout
      className="group bg-card border border-border/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all"
    >
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-full ${avatarTint(
              post.id
            )} flex items-center justify-center text-xs font-semibold select-none shrink-0`}
          >
            A
          </div>
          <span className="text-xs text-muted-foreground">
            Anonim · {timeAgo(post.createdAt)}
          </span>
        </div>
        {post.isOwner && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
            title="Hapus postingan"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-sm sm:text-base leading-relaxed text-foreground mb-5 whitespace-pre-wrap">
        {post.content}
      </p>

      <AnimatePresence>
        {confirmDelete && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-4"
          >
            <div className="bg-[#FFF5F5] dark:bg-rose-950/30 border border-destructive/20 rounded-xl p-3 flex items-center justify-between gap-3">
              <span className="text-xs text-destructive font-medium">
                Hapus cerita ini?
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-3 text-xs rounded-full"
                  onClick={() => setConfirmDelete(false)}
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 px-3 text-xs rounded-full"
                  onClick={() => onDelete(post.id)}
                >
                  Hapus
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(REACTION_CONFIG) as ReactionType[]).map((key) => {
          const count = localReactions[key] || 0;
          const reacted = reactedWith.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleReact(key)}
              disabled={!!reacting}
              title={REACTION_CONFIG[key].label}
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all ${
                reacted
                  ? "bg-secondary border-primary/30 text-primary font-medium"
                  : "bg-background border-border/80 hover:border-primary/30 hover:bg-secondary/50 text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="leading-none">{REACTION_CONFIG[key].emoji}</span>
              {count > 0 && <span>{count}</span>}
            </button>
          );
        })}
        {total > 0 && (
          <span className="text-xs text-muted-foreground ml-1.5">
            {total} dukungan
          </span>
        )}
      </div>
    </motion.article>
  );
}

function ComposeModal({
  onClose,
  onPosted,
}: {
  onClose: () => void;
  onPosted: (post: Post) => void;
}) {
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCrisis, setIsCrisis] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleSubmit = async () => {
    if (!content.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    setIsCrisis(false);
    try {
      const data = await createCommunityPost(content.trim());
      onPosted({ ...data.data, isOwner: true });
      onClose();
    } catch (err: any) {
      if (err.isCrisis) setIsCrisis(true);
      setError(err.message || "Belum berhasil mengirim postingan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/35 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        className="w-full max-w-lg bg-card border border-border rounded-3xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-primary">
              <Users className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-foreground">
              Berbagi Cerita Anonim
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-start gap-2.5 bg-background rounded-2xl p-3.5 border border-border/70">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Identitasmu <strong>100% anonim</strong>. Ruang ini bebas kolom komentar—hanya reaksi dukungan yang hangat.
            </p>
          </div>

          <div>
            <Textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, 280))}
              placeholder="Apa yang sedang ingin kamu lepaskan hari ini?"
              className="min-h-[130px] resize-none rounded-2xl text-sm leading-relaxed bg-background/60"
            />
            <div className="flex justify-between items-center mt-2 text-xs text-muted-foreground">
              <span className={content.length > 250 ? "text-amber-700 font-medium" : ""}>
                {content.length}/280
              </span>
              <span>Maks 5 cerita/hari</span>
            </div>
          </div>

          {error && (
            <div
              className={`text-xs rounded-2xl p-4 leading-relaxed space-y-2 ${
                isCrisis
                  ? "bg-[#FFF5F5] dark:bg-[#2A1518] border border-[#C1121F]/20 text-[#7F1D1D] dark:text-rose-200"
                  : "bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-900 dark:text-amber-200"
              }`}
            >
              <p>{error}</p>
              {isCrisis && (
                <a
                  href="tel:119"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#9F1239] dark:text-rose-200 underline"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Hubungi 119 ext 8 sekarang
                </a>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={onClose} className="rounded-full">
              Batal
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!content.trim() || submitting}
              className="rounded-full px-5"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
              ) : (
                <Send className="w-3.5 h-3.5 mr-1.5" />
              )}
              Bagikan
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function CommunityPage() {
  const { isAuthenticated, loading: authLoading } = useSession();
  const router = useRouter();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCompose, setShowCompose] = useState(false);
  const [postCount, setPostCount] = useState(0);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/community");
    }
  }, [isAuthenticated, authLoading, router]);

  const loadPosts = useCallback(async (p = 1, append = false) => {
    if (p === 1) setLoading(true);
    else setLoadingMore(true);
    setError(null);
    try {
      const data = await getCommunityPosts(p);
      setPosts((prev) => (append ? [...prev, ...data.data] : data.data));
      setHasMore(p < data.pagination.pages);
      setPostCount(data.pagination.total);
      setPage(p);
    } catch {
      setError("Belum dapat memuat cerita komunitas.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) loadPosts(1);
  }, [isAuthenticated, loadPosts]);

  if (authLoading || !isAuthenticated) return null;

  return (
    <>
      <AnimatePresence>
        {showCompose && (
          <ComposeModal
            onClose={() => setShowCompose(false)}
            onPosted={(post) => {
              setPosts((prev) => [post, ...prev]);
              setPostCount((c) => c + 1);
            }}
          />
        )}
      </AnimatePresence>

      <div className="min-h-screen bg-background pt-24 pb-20">
        <Container className="max-w-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-secondary px-3 py-1 rounded-full">
                <Users className="w-3.5 h-3.5" />
                Ruang Saling Menguatkan
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Papan Komunitas Anonim
              </h1>
              <p className="text-sm text-muted-foreground">
                {postCount > 0
                  ? `${postCount} cerita dibagikan secara anonim`
                  : "Berbagi tanpa nama, dukung sesama dengan reaksi hangat."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => loadPosts(1)}
                disabled={loading}
                title="Muat ulang"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
              <Button
                onClick={() => setShowCompose(true)}
                className="rounded-full px-5"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Berbagi Cerita
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-card border border-border/80 rounded-2xl p-4">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Semua cerita di sini <strong>anonim sepenuhnya</strong> tanpa kolom komentar agar tetap aman. Jika kamu sedang dalam krisis berat, hubungi{" "}
              <strong className="text-foreground">119 ext 8</strong> (Into The Light, 24 jam).
            </p>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-2xl bg-card border border-border animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button size="sm" variant="outline" onClick={() => loadPosts(1)} className="rounded-full">
                Coba Lagi
              </Button>
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-card border border-border rounded-3xl p-12 text-center space-y-4">
              <div className="flex justify-center">
                <TactileIcon icon={Users} tone="rose" size="lg" />
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-base text-foreground">
                  Belum ada cerita hari ini
                </p>
                <p className="text-sm text-muted-foreground">
                  Jadilah yang pertama membagikan perasaanmu secara anonim.
                </p>
              </div>
              <Button onClick={() => setShowCompose(true)} className="rounded-full">
                <Plus className="w-4 h-4 mr-1.5" />
                Mulai Berbagi
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence mode="popLayout">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onReact={async (id, r) => {
                      await reactToPost(id, r);
                    }}
                    onDelete={async (id) => {
                      await deleteCommunityPost(id);
                      setPosts((prev) => prev.filter((p) => p.id !== id));
                      setPostCount((c) => Math.max(0, c - 1));
                    }}
                  />
                ))}
              </AnimatePresence>

              {hasMore && (
                <div className="pt-2 flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => loadPosts(page + 1, true)}
                    disabled={loadingMore}
                    className="rounded-full px-6"
                  >
                    {loadingMore && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    )}
                    Muat Lebih Banyak
                  </Button>
                </div>
              )}
            </div>
          )}
        </Container>
      </div>
    </>
  );
}
