import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import {
  Rss,
  Loader2,
  RefreshCw,
  MessageSquare,
  Send,
  Trash2,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  ThumbsDown,
  Users,
  Globe,
  SortAsc,
  SortDesc,
  PenLine,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/avatar";
import { toast } from "sonner";
import { useGetMe } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import { cn } from "@/lib/utils";

type Comment = {
  id: number;
  body: string;
  createdAt: string;
  userId: number;
  nickname: string;
  avatarSlots: any;
  activeAvatarSlot: number;
};

type Post = {
  id: number;
  kind: "wall" | "quest";
  questId: number | null;
  body: string;
  imageUrl?: string | null;
  createdAt: string;
  author: {
    id: number;
    nickname: string;
    avatarSlots: any;
    activeAvatarSlot: number;
  };
  reactions: { emoji: string; count: number; myReaction: boolean }[];
  commentCount: number;
  likes: number;
  dislikes: number;
  score: number;
  myVote: 0 | 1 | -1;
  quest: { id: number; title: string } | null;
};

type FeedFilter = "all" | "quest" | "wall" | "following";
type SortMode = "new" | "top";

function fmtTime(s: string) {
  try {
    return formatDistanceToNow(new Date(s), { addSuffix: true, locale: ru });
  } catch {
    return "";
  }
}

function PostCard({
  post,
  me,
  onVote,
  onDelete,
}: {
  post: Post;
  me: any;
  onVote: (id: number, value: 1 | -1) => void;
  onDelete: (id: number) => void;
}) {
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [postingComment, setPostingComment] = useState(false);
  const [localCount, setLocalCount] = useState(post.commentCount);

  const loadComments = useCallback(async () => {
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/wall/posts/${post.id}/comments`, { credentials: "include" });
      if (res.ok) setComments(await res.json());
    } catch {}
    setLoadingComments(false);
  }, [post.id]);

  useEffect(() => {
    if (showComments) loadComments();
  }, [showComments, loadComments]);

  const submitComment = async () => {
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/wall/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: commentText.trim() }),
      });
      if (res.ok) {
        const c: Comment = await res.json();
        setComments((prev) => [...prev, c]);
        setLocalCount((n) => n + 1);
        setCommentText("");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error((err as any).error ?? "Ошибка");
      }
    } catch {
      toast.error("Ошибка сети");
    }
    setPostingComment(false);
  };

  const deleteComment = async (id: number) => {
    const res = await fetch(`/api/wall/comments/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== id));
      setLocalCount((n) => Math.max(0, n - 1));
    }
  };

  const handleDelete = async () => {
    const res = await fetch(`/api/wall/posts/${post.id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) onDelete(post.id);
    else toast.error("Не удалось удалить пост");
  };

  const scoreSign = post.score > 0 ? "+" : "";
  const isOwn = me?.id === post.author.id;
  const isMod = me?.role === "moderator";

  return (
    <div className="border-2 border-border bg-card p-4">
      <div className="flex items-start gap-3 mb-3">
        <Link href={`/u/${post.author.id}`}>
          <UserAvatar
            slots={post.author.avatarSlots}
            active={post.author.activeAvatarSlot}
            nickname={post.author.nickname}
            size={36}
            className="hover:opacity-80 transition-opacity cursor-pointer"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <Link href={`/u/${post.author.id}`}>
              <span className="font-bold text-sm font-mono hover:text-primary transition-colors cursor-pointer">
                @{post.author.nickname}
              </span>
            </Link>
            {post.kind === "quest" && (
              <span className="text-[10px] font-mono bg-primary/10 text-primary border border-primary/30 px-1.5 py-0.5 uppercase font-bold">
                Квест
              </span>
            )}
            <span className="text-xs font-mono text-muted-foreground">{fmtTime(post.createdAt)}</span>
            {(isOwn || isMod) && (
              <button
                onClick={() => void handleDelete()}
                className="ml-auto text-muted-foreground hover:text-destructive transition-colors"
                title="Удалить"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{post.body}</p>
        </div>
      </div>

      {post.imageUrl && (
        <Link href={post.quest ? `/quests/${post.quest.id}` : `/u/${post.author.id}`}>
          <div className="mb-3 border border-border overflow-hidden cursor-pointer hover:border-primary transition-colors">
            <img src={post.imageUrl} alt="вложение" className="w-full max-h-72 object-cover" />
          </div>
        </Link>
      )}

      {post.quest && (
        <Link href={`/quests/${post.quest.id}`}>
          <div className="mb-3 border border-primary/40 bg-primary/5 p-2 cursor-pointer hover:border-primary transition-colors">
            <span className="text-xs font-mono text-primary font-bold">→ {post.quest.title}</span>
          </div>
        </Link>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => onVote(post.id, 1)}
          disabled={!me}
          className={cn(
            "text-xs font-mono px-2 py-0.5 border transition-colors flex items-center gap-1",
            post.myVote === 1 ? "border-primary bg-primary/15 text-primary" : "border-border bg-card hover:border-primary/50",
            !me && "opacity-60 cursor-not-allowed",
          )}
          title="Нравится (+2 XP автору)"
        >
          <ThumbsUp className="h-3 w-3" /> {post.likes}
        </button>
        <button
          onClick={() => onVote(post.id, -1)}
          disabled={!me}
          className={cn(
            "text-xs font-mono px-2 py-0.5 border transition-colors flex items-center gap-1",
            post.myVote === -1 ? "border-destructive bg-destructive/10 text-destructive" : "border-border bg-card hover:border-primary/50",
            !me && "opacity-60 cursor-not-allowed",
          )}
          title="Не нравится"
        >
          <ThumbsDown className="h-3 w-3" /> {post.dislikes}
        </button>
        <span className={cn("text-xs font-mono font-bold", post.score > 0 ? "text-primary" : post.score < 0 ? "text-destructive" : "text-foreground")}>
          {scoreSign}{post.score}
        </span>
        <button
          onClick={() => setShowComments((v) => !v)}
          className="ml-auto flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {localCount}
          {showComments ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 border-t border-border pt-3 overflow-hidden"
          >
            {loadingComments && (
              <div className="flex items-center gap-1 text-xs font-mono text-muted-foreground mb-2">
                <Loader2 className="h-3 w-3 animate-spin" /> Загрузка…
              </div>
            )}
            <div className="space-y-2 mb-3">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 text-xs">
                  <UserAvatar slots={c.avatarSlots} active={c.activeAvatarSlot} nickname={c.nickname} size={22} />
                  <div className="flex-1 min-w-0">
                    <span className="font-bold font-mono">@{c.nickname}</span>
                    <span className="ml-1 text-muted-foreground">{fmtTime(c.createdAt)}</span>
                    <p className="mt-0.5 whitespace-pre-wrap break-words leading-snug">{c.body}</p>
                  </div>
                  {(me?.id === c.userId || me?.role === "moderator") && (
                    <button onClick={() => deleteComment(c.id)} className="text-muted-foreground hover:text-destructive transition-colors mt-0.5">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
              {!loadingComments && comments.length === 0 && (
                <p className="text-xs font-mono text-muted-foreground">Пока нет комментариев</p>
              )}
            </div>
            {me && (
              <div className="flex gap-2">
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submitComment(); } }}
                  placeholder="Оставь комментарий…"
                  className="rounded-none text-xs font-mono resize-none min-h-0 h-9 py-2"
                  maxLength={500}
                />
                <Button onClick={() => void submitComment()} disabled={postingComment || !commentText.trim()} size="sm" className="rounded-none shrink-0">
                  {postingComment ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PostComposer({ me, onPosted }: { me: any; onPosted: (post: Post) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/wall/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: text.trim() }),
      });
      if (res.ok) {
        const post = await res.json();
        onPosted(post);
        setText("");
        setOpen(false);
        toast.success("Пост опубликован! +2 XP за каждый лайк");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error((err as any).error ?? "Ошибка");
      }
    } catch {
      toast.error("Ошибка сети");
    }
    setBusy(false);
  };

  if (!me) return null;

  return (
    <div className="border-2 border-border bg-card p-4 mb-4">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 w-full text-left text-sm font-mono text-muted-foreground hover:text-foreground transition-colors"
        >
          <PenLine className="h-4 w-4 text-primary" />
          Поделись мыслью, фактом или новостью…
        </button>
      ) : (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Напиши что-нибудь интересное про Ярославль, поделись фактом или просто расскажи, как прошёл день…"
            className="rounded-none font-mono text-sm resize-none min-h-[80px]"
            maxLength={2000}
            autoFocus
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-muted-foreground">{text.length}/2000</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="rounded-none" onClick={() => { setOpen(false); setText(""); }}>
                Отмена
              </Button>
              <Button size="sm" className="rounded-none font-bold" onClick={() => void submit()} disabled={busy || !text.trim()}>
                {busy ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Send className="h-3 w-3 mr-1" />}
                Опубликовать
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default function FeedPage() {
  const { data: me } = useGetMe();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [sort, setSort] = useState<SortMode>("new");

  const load = useCallback(async (f: FeedFilter, s: SortMode) => {
    setLoading(true);
    try {
      let url = `/api/wall/feed?sort=${s}&limit=40`;
      if (f === "following") {
        url = `/api/users/me/following-feed?limit=40`;
      } else if (f !== "all") {
        url += `&kind=${f}`;
      }
      const res = await fetch(url, { credentials: "include" });
      if (res.ok) setPosts(await res.json());
      else if (res.status === 401) setPosts([]);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(filter, sort);
  }, [load, filter, sort]);

  const vote = async (id: number, value: 1 | -1) => {
    if (!me?.user) { toast.error("Войди, чтобы голосовать"); return; }
    const current = posts.find((p) => p.id === id);
    const willToggleOff = current?.myVote === value;
    try {
      const res = await fetch(`/api/wall/posts/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ value: willToggleOff ? 0 : value }),
      });
      if (res.ok) {
        const data = await res.json() as { likes: number; dislikes: number; score: number; myVote: 0 | 1 | -1 };
        setPosts((prev) => prev.map((p) => p.id === id ? { ...p, ...data } : p));
        if (!willToggleOff && value === 1) {
          toast.success("+2 XP автору поста!", { duration: 1500 });
        }
      }
    } catch { toast.error("Ошибка сети"); }
  };

  const deletePost = (id: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const onPosted = (post: Post) => {
    setPosts((prev) => [post, ...prev]);
  };

  if (!me?.user) {
    return (
      <div className="container max-w-screen-sm mx-auto px-4 py-20 text-center">
        <Rss className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h1 className="text-2xl font-black uppercase mb-3">Лента</h1>
        <p className="text-sm font-mono text-muted-foreground mb-6">Войди, чтобы видеть посты городских игроков</p>
        <Link href="/login"><Button className="rounded-none font-bold uppercase">Войти</Button></Link>
      </div>
    );
  }

  const FILTERS: { key: FeedFilter; label: string; icon: typeof Rss }[] = [
    { key: "all", label: "Все", icon: Globe },
    { key: "quest", label: "Квесты", icon: Rss },
    { key: "wall", label: "Посты", icon: PenLine },
    { key: "following", label: "Подписки", icon: UserPlus },
  ];

  return (
    <div className="container max-w-screen-sm mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Rss className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-black uppercase tracking-tight">Лента</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSort((s) => s === "new" ? "top" : "new")}
            className="p-2 border border-border hover:border-primary/50 transition-colors"
            title={sort === "new" ? "Сортировка: новые" : "Сортировка: топ"}
          >
            {sort === "new" ? <SortDesc className="h-4 w-4" /> : <SortAsc className="h-4 w-4" />}
          </button>
          <Button variant="outline" size="sm" className="rounded-none font-bold" onClick={() => load(filter, sort)} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="flex gap-1 mb-4 border-b border-border pb-3 overflow-x-auto">
        {FILTERS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold uppercase transition-colors border whitespace-nowrap",
              filter === key
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card hover:border-primary/50 text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}
      </div>

      <PostComposer me={me.user} onPosted={onPosted} />

      {loading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground font-mono text-sm">
          <Loader2 className="h-4 w-4 animate-spin mr-2" /> Загрузка…
        </div>
      )}

      {!loading && posts.length === 0 && (
        <div className="border-2 border-dashed border-border bg-card/50 p-14 text-center text-muted-foreground font-mono text-sm">
          <Rss className="h-8 w-8 mx-auto mb-3 opacity-40" />
          {filter === "following"
            ? "Подпишись на других игроков, чтобы видеть их посты здесь"
            : filter === "wall"
            ? "Пока нет пользовательских постов. Будь первым!"
            : "В ленте пока нет постов. Опубликуй свой!"}
        </div>
      )}

      <div className="space-y-4">
        {posts.map((post, i) => (
          <motion.div
            key={post.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.04, 0.4) }}
          >
            <PostCard post={post} me={me.user ?? null} onVote={vote} onDelete={deletePost} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
