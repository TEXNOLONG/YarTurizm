import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  useListChatChannels,
  useGetChatChannel,
  useListChatMessages,
  useCreateChatChannel,
  useSendChatMessage,
  useMarkChatRead,
  useSearchChatUsers,
  useListMyTeams,
  useListMyQuests,
  getListChatChannelsQueryKey,
  getListChatMessagesQueryKey,
  getGetChatChannelQueryKey,
  type ChatChannel,
  type ChatMessage,
  type ChatUser,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/avatar";
import {
  Loader2,
  Send,
  Plus,
  Search,
  MessageSquare,
  MapPin,
  Users,
  Compass,
  Link as LinkIcon,
  X,
  Phone,
  Video,
  Mic,
  MicOff,
  Image as ImageIcon,
  Trash2,
  Forward,
  Reply,
  Copy,
  Check,
  ChevronLeft,
  CornerUpLeft,
  Play,
  Pause,
  StopCircle,
  Camera,
  SwitchCamera,
  Pencil,
  Zap,
  ZapOff,
  MoreVertical,
} from "lucide-react";
import { WebRTCCall } from "@/components/webrtc-call";
import { GroupCall, GroupCallInviteBanner } from "@/components/group-call";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

// ─── Utils ────────────────────────────────────────────────────────────────────

function formatTime(d: string | Date | undefined | null): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
}

function formatLastSeen(d: string | Date | null | undefined): string {
  if (!d) return "не было в сети";
  const date = typeof d === "string" ? new Date(d) : d;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "только что";
  if (mins < 60) return `${mins} мин назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} дн назад`;
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
}

const PROFANITY_RE = [
  /блять/gi, /бляд/gi, /сука/gi, /хуй/gi, /пизд/gi, /ебан/gi, /мудак/gi,
  /fuck/gi, /shit/gi, /bitch/gi, /bastard/gi,
];

function censor(text: string): string {
  let s = text;
  for (const p of PROFANITY_RE) s = s.replace(p, (m) => "*".repeat(m.length));
  return s;
}

// ─── Online status hook ───────────────────────────────────────────────────────

function useOnlineStatus(userId: number | undefined) {
  const [isOnline, setIsOnline] = useState(false);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const check = async () => {
      try {
        const r = await fetch(`/api/chat/users/${userId}/status`, { credentials: "include" });
        if (!r.ok || !alive) return;
        const d = await r.json();
        setIsOnline(d.isOnline ?? false);
        setLastSeenAt(d.lastSeenAt ?? null);
      } catch { /* noop */ }
    };
    check();
    const id = setInterval(check, 30000);
    return () => { alive = false; clearInterval(id); };
  }, [userId]);
  return { isOnline, lastSeenAt };
}

// ─── Ping hook ────────────────────────────────────────────────────────────────

function usePing(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const ping = () => fetch("/api/auth/me/ping", { method: "POST", credentials: "include" }).catch(() => {});
    ping();
    const id = setInterval(ping, 60000);
    return () => clearInterval(id);
  }, [enabled]);
}

// ─── OnlineDot ────────────────────────────────────────────────────────────────

function OnlineDot({ online }: { online: boolean }) {
  if (!online) return null;
  return (
    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-card" />
  );
}

// ─── ChannelKindBadge ─────────────────────────────────────────────────────────

function ChannelKindBadge({ kind }: { kind: ChatChannel["kind"] }) {
  const map: Record<string, { label: string; className: string }> = {
    direct: { label: "ЛИЧНОЕ", className: "border-foreground/40" },
    group: { label: "ГРУППА", className: "border-blue-500/70 text-blue-400" },
    quest: { label: "КВЕСТ", className: "border-primary text-primary" },
    team: { label: "КОМАНДА", className: "border-secondary text-secondary" },
  };
  const m = map[kind];
  return (
    <span className={cn("text-[9px] font-mono font-bold uppercase border px-1.5 py-0.5", m.className)}>
      {m.label}
    </span>
  );
}

// ─── VoiceMessagePlayer ───────────────────────────────────────────────────────

function VoiceMessagePlayer({ url, duration: propDuration, mine }: { url: string; duration?: number; mine: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(propDuration ?? 0);
  const [speed, setSpeed] = useState(1);

  const bars = useMemo(() => {
    const seed = url.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    return Array.from({ length: 28 }, (_, i) => {
      const raw = ((seed * (i + 1) * 2654435761) >>> 0) % 100;
      return 18 + Math.round((raw / 100) * 62);
    });
  }, [url]);

  const progress = duration > 0 ? Math.min(elapsed / duration, 1) : 0;
  const filledBars = Math.floor(progress * bars.length);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { void audioRef.current.play(); setPlaying(true); }
  };

  const cycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className={cn("mt-1.5 flex items-center gap-2.5 rounded-2xl py-2 px-3 min-w-[200px] max-w-[260px]", mine ? "bg-primary-foreground/10" : "bg-muted/50")}>
      <audio
        ref={audioRef}
        src={url}
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { if (!propDuration) setDuration(e.currentTarget.duration); }}
        onEnded={() => { setPlaying(false); setElapsed(0); }}
        preload="metadata"
      />
      {/* Play/pause */}
      <button
        onClick={togglePlay}
        className={cn(
          "h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-colors",
          mine ? "bg-primary-foreground/20 hover:bg-primary-foreground/30 text-primary-foreground" : "bg-primary/15 hover:bg-primary/25 text-primary",
        )}
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
      </button>

      {/* Waveform + time row */}
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="flex items-end gap-px" style={{ height: 28 }}>
          {bars.map((h, i) => (
            <div
              key={i}
              className={cn("flex-1 rounded-full transition-colors duration-75",
                i < filledBars
                  ? mine ? "bg-primary-foreground/75" : "bg-primary"
                  : mine ? "bg-primary-foreground/25" : "bg-muted-foreground/35",
              )}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className={cn("text-[10px] font-mono tabular-nums", mine ? "text-primary-foreground/55" : "text-muted-foreground")}>
            {playing ? fmt(elapsed) : fmt(duration)}
          </span>
          <button
            onClick={cycleSpeed}
            className={cn("text-[10px] font-bold font-mono leading-none border px-1 py-0.5 rounded transition-colors",
              mine ? "border-primary-foreground/20 text-primary-foreground/55 hover:text-primary-foreground/80" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {speed}×
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── VideoNotePlayer ──────────────────────────────────────────────────────────

function VideoNotePlayer({ url }: { url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const bgRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const SIZE = 180;
  const R = 86;
  const CIRC = 2 * Math.PI * R;

  const toggle = () => {
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
      bgRef.current?.pause();
      setPlaying(false);
    } else {
      void videoRef.current.play();
      void bgRef.current?.play();
      setPlaying(true);
    }
  };

  return (
    <div
      className="mt-2 relative cursor-pointer shrink-0"
      style={{ width: SIZE, height: SIZE }}
      onClick={toggle}
    >
      {/* Blurred circular background */}
      <video
        ref={bgRef}
        src={url}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none rounded-full"
        style={{ filter: "blur(14px)", transform: "scale(1.15)" }}
        playsInline preload="metadata" muted tabIndex={-1}
      />
      <div className="absolute inset-0 bg-black/30 pointer-events-none rounded-full" />

      {/* Circle-clipped foreground video */}
      <div className="absolute inset-0 rounded-full overflow-hidden">
        <video
          ref={videoRef}
          src={url}
          className="w-full h-full object-cover"
          playsInline preload="metadata"
          onEnded={() => { setPlaying(false); setProgress(0); if (bgRef.current) bgRef.current.currentTime = 0; }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration > 0) setProgress(v.currentTime / v.duration);
            if (bgRef.current && Math.abs(bgRef.current.currentTime - v.currentTime) > 0.3) {
              bgRef.current.currentTime = v.currentTime;
            }
          }}
        />
        {!playing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full">
            <Play className="h-10 w-10 text-white drop-shadow-lg" />
          </div>
        )}
      </div>

      {/* Circular progress ring */}
      {playing && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ filter: "drop-shadow(0 0 3px hsl(var(--primary)))" }}
        >
          <circle
            cx={SIZE / 2} cy={SIZE / 2} r={R}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - progress)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            className="transition-all duration-300"
          />
        </svg>
      )}
    </div>
  );
}

// ─── StoryCircles ─────────────────────────────────────────────────────────────

function StoryCircles({ channels, myId, onSelect }: { channels: ChatChannel[]; myId: number | undefined; onSelect: (id: number) => void }) {
  const directs = channels.filter((c) => c.kind === "direct").slice(0, 12);
  if (directs.length === 0) return null;

  return (
    <div className="border-b border-border/50 bg-muted/10 px-3 py-2.5">
      <div className="flex gap-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        {directs.map((c) => {
          const other = c.members?.find((m: any) => m.userId !== myId);
          const hasUnread = c.unread > 0;
          return (
            <motion.button
              key={c.id}
              onClick={() => onSelect(c.id)}
              whileTap={{ scale: 0.92 }}
              className="flex flex-col items-center gap-1 shrink-0 min-w-[52px]"
            >
              <div className={cn(
                "p-0.5 rounded-full",
                hasUnread
                  ? "bg-gradient-to-tr from-primary via-secondary to-primary"
                  : "bg-muted",
              )}>
                <div className="rounded-full bg-card p-0.5">
                  <UserAvatar nickname={c.title} active={other?.activeAvatarSlot ?? 0} size={40} />
                </div>
              </div>
              <span className="text-[9px] font-mono text-muted-foreground truncate w-full text-center leading-tight">
                {c.title.split(" ")[0]}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// ─── MessageAttachment ────────────────────────────────────────────────────────

function MessageAttachment({ attachment, mine }: { attachment: ChatMessage["attachment"] | null; mine: boolean }) {
  if (!attachment) return null;
  const att = attachment as any;
  if (att.kind === "image") {
    return (
      <a href={att.url} target="_blank" rel="noopener noreferrer" className="mt-2 block max-w-xs">
        <img src={att.url} alt="Изображение" className="w-full rounded-lg max-h-64 object-contain border border-white/10" loading="lazy" />
      </a>
    );
  }
  if (att.kind === "voice") {
    return <VoiceMessagePlayer url={att.url} duration={att.duration} mine={mine} />;
  }
  if (att.kind === "video_note") {
    return <VideoNotePlayer url={att.url} />;
  }
  if (att.kind === "quest_link") {
    return (
      <Link href={`/quests/${att.questId}`} className="mt-2 flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/15 px-3 py-2 hover:bg-primary/25 transition-colors">
        <Compass className="h-4 w-4 text-primary shrink-0" />
        <div className="flex flex-col">
          <span className="text-[10px] font-mono uppercase text-primary font-bold">Квест</span>
          <span className="text-sm font-bold">Открыть квест #{att.questId}</span>
        </div>
      </Link>
    );
  }
  if (att.kind === "team_invite") {
    return (
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-secondary/40 bg-secondary/15 px-3 py-2">
        <Users className="h-4 w-4 text-secondary shrink-0" />
        <div className="flex flex-col">
          <span className="text-[10px] font-mono uppercase text-secondary font-bold">Приглашение в команду</span>
          <span className="text-sm font-bold">Код: <span className="font-mono">{att.joinCode}</span></span>
        </div>
      </div>
    );
  }
  return null;
}

// ─── ContextMenu ──────────────────────────────────────────────────────────────

interface ContextMenuProps {
  x: number;
  y: number;
  mine: boolean;
  onDelete: () => void;
  onForward: () => void;
  onReply: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onClose: () => void;
}

function ContextMenu({ x, y, mine, onDelete, onForward, onReply, onCopy, onEdit, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [onClose]);

  const adjustedX = Math.min(x, window.innerWidth - 180);
  const adjustedY = Math.min(y, window.innerHeight - 220);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.1 }}
      style={{ position: "fixed", left: adjustedX, top: adjustedY, zIndex: 9999 }}
      className="bg-card border-2 border-border shadow-2xl min-w-[160px] py-1 rounded-lg"
    >
      {[
        { icon: Reply, label: "Ответить", action: onReply },
        { icon: Forward, label: "Переслать", action: onForward },
        { icon: Copy, label: "Копировать", action: onCopy },
        ...(mine ? [{ icon: Pencil, label: "Редактировать", action: onEdit }] : []),
        ...(mine ? [{ icon: Trash2, label: "Удалить", action: onDelete, danger: true }] : []),
      ].map(({ icon: Icon, label, action, danger }) => (
        <button
          key={label}
          onClick={() => { action(); onClose(); }}
          className={cn(
            "w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-mono hover:bg-muted/60 transition-colors text-left",
            (danger as boolean | undefined) && "text-destructive hover:bg-destructive/10",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </button>
      ))}
    </motion.div>
  );
}

// ─── ChannelContextMenu ───────────────────────────────────────────────────────

function ChannelContextMenu({
  channel,
  onDeleteMe,
  onDeleteAll,
  onClose,
}: {
  channel: ChatChannel;
  onDeleteMe: () => void;
  onDeleteAll: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.1 }}
      className="absolute right-2 top-2 z-50 bg-card border-2 border-border shadow-2xl min-w-[190px] py-1 rounded-lg"
    >
      <button
        onClick={() => { onDeleteMe(); onClose(); }}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-mono hover:bg-muted/60 transition-colors text-left text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="h-4 w-4 shrink-0" />
        Удалить у меня
      </button>
      {channel.kind === "direct" && (
        <button
          onClick={() => { onDeleteAll(); onClose(); }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-mono hover:bg-muted/60 transition-colors text-left text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          Удалить у обоих
        </button>
      )}
    </motion.div>
  );
}

// ─── ForwardDialog ────────────────────────────────────────────────────────────

function ForwardDialog({
  messageId,
  currentChannelId,
  channels,
  onDone,
}: {
  messageId: number;
  currentChannelId: number;
  channels: ChatChannel[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(true);
  const qc = useQueryClient();

  const forward = async (toChannelId: number) => {
    try {
      const r = await fetch(`/api/chat/messages/${messageId}/forward`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ toChannelId }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка пересылки");
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(toChannelId) });
      qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
      toast.success("Сообщение переслано");
      setOpen(false);
      onDone();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const targets = channels.filter((c) => c.id !== currentChannelId);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); onDone(); } }}>
      <DialogContent className="rounded-none border-2 max-w-md" open={open}>
        <DialogHeader>
          <DialogTitle className="font-black uppercase">Переслать в...</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {targets.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Нет доступных чатов</p>
          ) : (
            targets.map((c) => (
              <button
                key={c.id}
                onClick={() => forward(c.id)}
                className="w-full text-left flex items-center gap-3 px-3 py-2.5 hover:bg-muted/60 rounded transition-colors"
              >
                <div className="h-8 w-8 rounded-full bg-primary/15 border-2 border-primary/40 flex items-center justify-center shrink-0">
                  {c.kind === "direct" ? <MessageSquare className="h-4 w-4 text-primary" /> :
                   c.kind === "team" ? <Users className="h-4 w-4 text-secondary" /> :
                   <MapPin className="h-4 w-4 text-primary" />}
                </div>
                <span className="font-bold text-sm truncate">{c.title}</span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── NewChannelDialog ─────────────────────────────────────────────────────────

function NewChannelDialog({ onCreated }: { onCreated: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"direct" | "group" | "team" | "quest">("direct");
  const [q, setQ] = useState("");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupMemberIds, setGroupMemberIds] = useState<number[]>([]);
  const { data: searchResults } = useSearchChatUsers({ q }, { query: { enabled: q.length >= 1 && (tab === "direct" || tab === "group") } });
  const { data: myTeams } = useListMyTeams({ query: { enabled: tab === "team" } });
  const { data: myQuests } = useListMyQuests({ query: { enabled: tab === "quest" } });
  const create = useCreateChatChannel();

  const handleCreate = (body: { kind: "direct"; memberIds: [number] } | { kind: "group"; title: string; memberIds: number[] } | { kind: "team"; teamId: number } | { kind: "quest"; questId: number }) => {
    create.mutate({ data: body }, {
      onSuccess: (ch: ChatChannel) => { setOpen(false); onCreated(ch.id); },
      onError: (err: Error) => toast.error(err.message),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-none h-9 font-bold uppercase text-xs gap-1">
          <Plus className="h-4 w-4" /> Новый
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-none border-2 max-w-md" open={open}>
        <DialogHeader>
          <DialogTitle className="font-black uppercase">Новый чат</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-1 mb-3">
          {(["direct", "group", "team", "quest"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cn("py-2 text-[10px] font-mono font-bold uppercase border-2", tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
              {t === "direct" ? "Личное" : t === "group" ? "Группа" : t === "team" ? "Команда" : "Квест"}
            </button>
          ))}
        </div>
        {tab === "direct" && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 border-2 border-border px-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Никнейм игрока..." className="border-0 focus-visible:ring-0 px-0" />
            </div>
            <div className="space-y-1 max-h-72 overflow-y-auto">
              {(searchResults ?? []).map((u: ChatUser) => (
                <button key={u.id} onClick={() => handleCreate({ kind: "direct", memberIds: [u.id] })} className="w-full text-left flex items-center gap-3 px-2 py-2 hover:bg-muted/60">
                  <UserAvatar nickname={u.nickname} active={u.activeAvatarSlot} size={36} />
                  <div className="flex-1">
                    <div className="font-bold text-sm">{u.nickname}</div>
                    {u.city && <div className="text-[10px] text-muted-foreground font-mono">{u.city}</div>}
                  </div>
                </button>
              ))}
              {q.length > 0 && (searchResults?.length ?? 0) === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">Никого не найдено</p>
              )}
            </div>
          </div>
        )}
        {tab === "group" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-2 border-border px-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
              <Input value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder="Название группы..." className="border-0 focus-visible:ring-0 px-0" maxLength={64} />
            </div>
            <div className="flex items-center gap-2 border-2 border-border px-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Добавить участников..." className="border-0 focus-visible:ring-0 px-0" />
            </div>
            {groupMemberIds.length > 0 && (
              <p className="text-[10px] font-mono text-primary">Участников: {groupMemberIds.length}</p>
            )}
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {(searchResults ?? []).map((u: ChatUser) => {
                const sel = groupMemberIds.includes(u.id);
                return (
                  <button key={u.id} onClick={() => setGroupMemberIds((ids) => sel ? ids.filter((i) => i !== u.id) : [...ids, u.id])} className={cn("w-full text-left flex items-center gap-3 px-2 py-2 rounded transition-colors", sel ? "bg-primary/10" : "hover:bg-muted/60")}>
                    <UserAvatar nickname={u.nickname} active={u.activeAvatarSlot} size={32} />
                    <span className="text-sm font-bold flex-1">{u.nickname}</span>
                    {sel && <Check className="h-4 w-4 text-primary" />}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => { if (groupTitle.trim() && groupMemberIds.length > 0) handleCreate({ kind: "group", title: groupTitle.trim(), memberIds: groupMemberIds }); else toast.error("Введите название и добавьте хотя бы одного участника"); }}
              disabled={create.isPending}
              className="w-full py-2.5 bg-primary text-primary-foreground font-bold uppercase text-sm hover:bg-primary/80 transition-colors disabled:opacity-50"
            >
              {create.isPending ? "Создаём..." : "Создать группу"}
            </button>
          </div>
        )}
        {tab === "team" && (
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {(myTeams ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Вы не состоите в командах.</p>
            ) : (
              (myTeams ?? []).map((t: any) => (
                <button key={t.id} onClick={() => handleCreate({ kind: "team", teamId: t.id })} className="w-full text-left flex items-center gap-3 px-2 py-2 hover:bg-muted/60">
                  <Users className="h-5 w-5 text-secondary" />
                  <div className="flex-1">
                    <div className="font-bold text-sm">{t.name}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{t.memberCount} чел · {t.points} XP</div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
        {tab === "quest" && (
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {(myQuests ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">У вас нет квестов.</p>
            ) : (
              (myQuests ?? []).map((q: any) => (
                <button key={q.id} onClick={() => handleCreate({ kind: "quest", questId: q.id })} className="w-full text-left flex items-center gap-3 px-2 py-2 hover:bg-muted/60">
                  <Compass className="h-5 w-5 text-primary" />
                  <div className="flex-1">
                    <div className="font-bold text-sm line-clamp-1">{q.title}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{q.city} · сбор команды</div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── ShareDialog ──────────────────────────────────────────────────────────────

function ShareDialog({ channelId, onSent }: { channelId: number; onSent: () => void }) {
  const [open, setOpen] = useState(false);
  const { data: myQuests } = useListMyQuests({ query: { enabled: open } });
  const { data: myTeams } = useListMyTeams({ query: { enabled: open } });
  const send = useSendChatMessage();

  const sendQuest = (questId: number, title: string) => {
    send.mutate({ id: channelId, data: { body: `Зову на квест: ${title}`, attachment: { kind: "quest_link", questId } as any } }, {
      onSuccess: () => { setOpen(false); onSent(); },
      onError: (err: Error) => toast.error(err.message),
    });
  };
  const sendTeamInvite = (teamId: number, name: string, joinCode: string) => {
    send.mutate({ id: channelId, data: { body: `Приглашаю в команду «${name}»`, attachment: { kind: "team_invite", teamId, joinCode } as any } }, {
      onSuccess: () => { setOpen(false); onSent(); },
      onError: (err: Error) => toast.error(err.message),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="p-2 rounded-xl hover:bg-muted/60 transition-colors" title="Поделиться квестом или командой">
          <LinkIcon className="h-4 w-4 text-muted-foreground" />
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-none border-2 max-w-md" open={open}>
        <DialogHeader>
          <DialogTitle className="font-black uppercase">Поделиться</DialogTitle>
        </DialogHeader>
        <div>
          <p className="text-xs font-mono uppercase font-bold mb-2 text-primary">Квесты</p>
          <div className="space-y-1 max-h-48 overflow-y-auto mb-4">
            {(myQuests ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">У вас пока нет квестов.</p>
            ) : (
              (myQuests ?? []).map((q: any) => (
                <button key={q.id} onClick={() => sendQuest(q.id, q.title)} className="w-full text-left flex items-center gap-2 px-2 py-2 hover:bg-muted/60">
                  <Compass className="h-4 w-4 text-primary" />
                  <span className="text-sm font-bold line-clamp-1">{q.title}</span>
                </button>
              ))
            )}
          </div>
          <p className="text-xs font-mono uppercase font-bold mb-2 text-secondary">Команды</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {(myTeams ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">Вы не состоите в командах.</p>
            ) : (
              (myTeams ?? []).map((t: any) => (
                <button key={t.id} onClick={() => sendTeamInvite(t.id, t.name, t.joinCode)} className="w-full text-left flex items-center gap-2 px-2 py-2 hover:bg-muted/60">
                  <Users className="h-4 w-4 text-secondary" />
                  <div className="flex-1">
                    <div className="text-sm font-bold">{t.name}</div>
                    <div className="text-[10px] font-mono text-muted-foreground">Код: {t.joinCode}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── MessageBubble ────────────────────────────────────────────────────────────

interface MessageBubbleProps {
  m: ChatMessage & { authorNickname?: string; authorAvatarSlot?: number; deletedAt?: string | null; editedAt?: string | null; forwardedFromNickname?: string | null; replyToId?: number | null; replyToBody?: string | null; replyToNickname?: string | null };
  mine: boolean;
  profanityFilter: boolean;
  onContextMenu: (e: React.MouseEvent | React.TouchEvent, msg: any) => void;
}

function MessageBubble({ m, mine, profanityFilter, onContextMenu }: MessageBubbleProps) {
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    longPressTimer.current = setTimeout(() => onContextMenu(e, m), 500);
  };
  const handleTouchEnd = () => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  };

  // Don't render deleted messages at all
  if (m.deletedAt) return null;

  const body = profanityFilter && m.body ? censor(m.body) : m.body;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className={cn("flex items-end gap-2 group px-1", mine ? "flex-row-reverse" : "")}
    >
      {/* Avatar */}
      <div className="relative shrink-0 mb-0.5">
        <UserAvatar nickname={m.authorNickname ?? "?"} active={m.authorAvatarSlot ?? 0} size={28} />
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "relative max-w-[75%] md:max-w-[65%] select-text",
          mine ? "items-end" : "items-start",
        )}
        onContextMenu={(e) => { e.preventDefault(); onContextMenu(e, m); }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchEnd}
      >
        <div className={cn(
          "px-3 py-2 rounded-2xl shadow-sm",
          mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-card border border-border/60",
        )}>
          {/* Author name (not mine) */}
          {!mine && (
            <div className="text-[10px] font-mono font-bold uppercase text-primary mb-1 opacity-80">
              {m.authorNickname}
            </div>
          )}

          {/* Forwarded from */}
          {m.forwardedFromNickname && (
            <div className={cn("flex items-center gap-1 mb-1 text-[10px] font-mono opacity-70 border-l-2 pl-2", mine ? "border-primary-foreground/40" : "border-primary/60")}>
              <Forward className="h-2.5 w-2.5 shrink-0" />
              Переслано от {m.forwardedFromNickname}
            </div>
          )}

          {/* Reply quote */}
          {m.replyToId && (
            <div className={cn("flex flex-col mb-1.5 pl-2 border-l-2 opacity-70 text-[11px]", mine ? "border-primary-foreground/40" : "border-primary/50")}>
              <span className="font-bold font-mono">{m.replyToNickname}</span>
              <span className="line-clamp-1">{m.replyToBody}</span>
            </div>
          )}

          {/* Message body */}
          {m.body && <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">{body}</div>}
          <MessageAttachment attachment={m.attachment} mine={mine} />

          {/* Time + edited */}
          <div className={cn("text-[9px] font-mono mt-1 flex items-center justify-end gap-1", mine ? "text-primary-foreground/50" : "text-muted-foreground/70")}>
            {m.editedAt && <span className="opacity-70">изменено</span>}
            {formatTime(m.createdAt)}
            {mine && <Check className="h-2.5 w-2.5" />}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── ChatHeaderMenu ───────────────────────────────────────────────────────────

function ChatHeaderMenu({ channel, onClose }: { channel: ChatChannel; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => { document.removeEventListener("mousedown", handler); document.removeEventListener("touchstart", handler); };
  }, [open]);

  const deleteChannel = async (scope: "me" | "all") => {
    try {
      const r = await fetch(`/api/chat/channels/${channel.id}?scope=${scope}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка");
      qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
      toast.success(scope === "all" ? "Чат удалён у обоих" : "Чат удалён у вас");
      onClose?.();
    } catch (e: any) { toast.error(e.message); }
    setOpen(false);
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-2 rounded-xl hover:bg-muted/60 transition-colors"
        aria-label="Действия"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-1 z-50 bg-card border-2 border-border shadow-2xl min-w-[200px] py-1 rounded-lg"
          >
            <button
              onClick={() => void deleteChannel("me")}
              className="w-full flex items-center gap-2.5 px-3 py-3 text-sm font-mono hover:bg-destructive/10 transition-colors text-left text-destructive"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              Удалить у меня
            </button>
            {channel.kind === "direct" && (
              <button
                onClick={() => void deleteChannel("all")}
                className="w-full flex items-center gap-2.5 px-3 py-3 text-sm font-mono hover:bg-destructive/10 transition-colors text-left text-destructive"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                Удалить у обоих
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── ChannelView ──────────────────────────────────────────────────────────────

function ChannelView({
  channelId,
  onClose,
  allChannels,
}: {
  channelId: number;
  onClose?: () => void;
  allChannels: ChatChannel[];
}) {
  const qc = useQueryClient();
  const { data: me } = useGetMe();
  const { data: channel } = useGetChatChannel(channelId);
  const { data: messages } = useListChatMessages(channelId, undefined, { query: { refetchOnMount: "always" } });
  const send = useSendChatMessage();
  const markRead = useMarkChatRead();

  const [text, setText] = useState("");
  const [profanityFilter, setProfanityFilter] = useState(true);
  const [callOpen, setCallOpen] = useState(false);
  const [callType, setCallType] = useState<"audio" | "video">("audio");
  const [groupCallOpen, setGroupCallOpen] = useState(false);
  const [groupCallType, setGroupCallType] = useState<"audio" | "video">("audio");
  const [roomInvite, setRoomInvite] = useState<{ fromNickname: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Image upload
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageUploading, setImageUploading] = useState(false);

  // Voice recorder
  const [recording, setRecording] = useState(false);
  const [recDuration, setRecDuration] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recStartRef = useRef<number>(0);

  // Video note (пятиугольник) recorder
  const [videoRecording, setVideoRecording] = useState(false);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<Blob[]>([]);
  const videoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoStartRef = useRef<number>(0);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const videoBgRef = useRef<(HTMLVideoElement | null)[]>([]);
  // Default to back camera so torch works immediately
  const facingModeRef = useRef<"user" | "environment">("environment");
  // DOM refs for timer/ring — updated directly to avoid re-renders that cause flicker
  const videoTimerTextRef = useRef<HTMLParagraphElement | null>(null);
  const videoRingRef = useRef<SVGCircleElement | null>(null);

  // Context menu
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; msg: any } | null>(null);

  // Reply state
  const [replyTo, setReplyTo] = useState<{ id: number; body: string; nickname: string } | null>(null);

  // Forward state
  const [forwardMsgId, setForwardMsgId] = useState<number | null>(null);

  // Edit state
  const [editingMsg, setEditingMsg] = useState<{ id: number; body: string } | null>(null);
  const [editText, setEditText] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  // Video note torch state
  const [torchOn, setTorchOn] = useState(false);
  const torchRef = useRef(false);
  // Track facing mode in state so mirror CSS updates on flip
  const [facingModeState, setFacingModeState] = useState<"user" | "environment">("environment");
  // Prevent uploading partial clip when flipping camera
  const isFlippingRef = useRef(false);

  const myId = me?.user?.id;
  const otherMember = channel?.kind === "direct" ? channel.members?.find((m: any) => m.userId !== myId) : undefined;

  // Online status for direct chats
  const { isOnline, lastSeenAt } = useOnlineStatus(otherMember?.userId);

  useEffect(() => {
    fetch("/api/settings", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (typeof d.profanityFilter === "boolean") setProfanityFilter(d.profanityFilter); })
      .catch(() => {});
  }, []);

  const sendWithAttachment = (attachment: Record<string, unknown>, body = "") => {
    send.mutate({ id: channelId, data: { body, attachment: attachment as any } }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
        qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
      },
      onError: (err: Error) => toast.error(err.message),
    });
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/image", { method: "POST", credentials: "include", body: fd });
      const data = await res.json();
      if (!data.url) throw new Error(data.message ?? "Ошибка загрузки");
      sendWithAttachment({ kind: "image", url: data.url });
    } catch { toast.error("Не удалось загрузить изображение"); }
    finally { setImageUploading(false); e.target.value = ""; }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg";
      const recorder = new MediaRecorder(stream, { mimeType });
      recChunksRef.current = [];
      recorder.ondataavailable = (e) => recChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunksRef.current, { type: mimeType });
        const dur = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        try {
          const fd = new FormData();
          fd.append("file", blob, "voice.webm");
          const res = await fetch("/api/uploads/audio", { method: "POST", credentials: "include", body: fd });
          const data = await res.json();
          if (!data.url) throw new Error(data.message ?? "Ошибка загрузки");
          sendWithAttachment({ kind: "voice", url: data.url, duration: dur });
        } catch { toast.error("Не удалось отправить голосовое сообщение"); }
      };
      recorder.start();
      recorderRef.current = recorder;
      recStartRef.current = Date.now();
      setRecording(true);
      setRecDuration(0);
      recTimerRef.current = setInterval(() => setRecDuration(Math.round((Date.now() - recStartRef.current) / 1000)), 1000);
    } catch { toast.error("Нет доступа к микрофону"); }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
    setRecording(false);
  };

  // Attach stream to all visible video elements in the overlay
  const attachStream = (stream: MediaStream | null) => {
    const attach = (el: HTMLVideoElement | null) => {
      if (!el) return;
      el.srcObject = stream;
      if (stream) void el.play().catch(() => {});
    };
    attach(videoPreviewRef.current);
    videoBgRef.current.forEach(attach);
  };

  const startVideoNote = async (facingMode: "user" | "environment" = facingModeRef.current) => {
    try {
      // Stop old stream tracks (if any) without nulling out refs — onstop will handle it
      if (videoStreamRef.current && !isFlippingRef.current) {
        videoStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 480 }, height: { ideal: 480 }, aspectRatio: 1 },
        audio: true,
      });
      videoStreamRef.current = stream;
      facingModeRef.current = facingMode;
      setFacingModeState(facingMode);
      torchRef.current = false;
      setTorchOn(false);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "video/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      videoChunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) videoChunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        // Always stop the tracks belonging to THIS recorder's stream
        stream.getTracks().forEach((t) => t.stop());
        // If flipping, new stream is already live — don't touch refs or upload
        if (isFlippingRef.current) {
          isFlippingRef.current = false;
          return;
        }
        // Normal stop: clear everything
        attachStream(null);
        videoStreamRef.current = null;
        const blob = new Blob(videoChunksRef.current, { type: mimeType.split(";")[0] });
        if (blob.size < 1000) return;
        try {
          const fd = new FormData();
          fd.append("file", blob, "video_note.webm");
          const res = await fetch("/api/uploads/video", { method: "POST", credentials: "include", body: fd });
          const data = await res.json();
          if (!data.url) throw new Error(data.message ?? "Ошибка загрузки");
          sendWithAttachment({ kind: "video_note", url: data.url });
        } catch { toast.error("Не удалось отправить видео-кружочек"); }
      };
      recorder.start();
      videoRecorderRef.current = recorder;
      videoStartRef.current = Date.now();
      // Attach stream immediately (works both for first open and camera flip)
      attachStream(stream);
      setVideoRecording(true);
      if (videoTimerRef.current) clearInterval(videoTimerRef.current);
      // Update timer and ring directly in DOM — avoids React re-renders that cause screen flicker
      videoTimerRef.current = setInterval(() => {
        const dur = Math.round((Date.now() - videoStartRef.current) / 1000);
        const m = Math.floor(dur / 60);
        const s = String(dur % 60).padStart(2, "0");
        if (videoTimerTextRef.current) videoTimerTextRef.current.textContent = `${m}:${s} / 1:00`;
        if (videoRingRef.current) {
          const circ = 2 * Math.PI * 124;
          videoRingRef.current.style.strokeDashoffset = String(circ * (1 - dur / 60));
        }
        if (dur >= 60) stopVideoNote();
      }, 1000);
    } catch { toast.error("Нет доступа к камере"); }
  };

  const stopVideoNote = () => {
    videoRecorderRef.current?.stop();
    videoRecorderRef.current = null;
    if (videoTimerRef.current) { clearInterval(videoTimerRef.current); videoTimerRef.current = null; }
    setVideoRecording(false);
  };

  // Re-attach stream to video elements when recording overlay becomes visible
  // (ref callbacks alone are not enough after camera flips)
  useEffect(() => {
    if (!videoRecording) return;
    const stream = videoStreamRef.current;
    if (!stream) return;
    const els: (HTMLVideoElement | null)[] = [videoPreviewRef.current, ...videoBgRef.current];
    els.forEach((el) => {
      if (!el) return;
      if (el.srcObject !== stream) {
        el.srcObject = stream;
        void el.play().catch(() => {});
      }
    });
  }, [videoRecording]);

  const flipCamera = () => {
    const next: "user" | "environment" = facingModeRef.current === "user" ? "environment" : "user";
    if (videoRecorderRef.current && videoRecorderRef.current.state === "recording") {
      isFlippingRef.current = true;
      videoRecorderRef.current.stop();
      videoRecorderRef.current = null;
      if (videoTimerRef.current) { clearInterval(videoTimerRef.current); videoTimerRef.current = null; }
      videoChunksRef.current = [];
    }
    void startVideoNote(next);
  };

  // SSE subscription for chat messages
  useEffect(() => {
    if (!channelId || !me?.user) return;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const url = `${base}/api/chat/channels/${channelId}/stream`;
    const es = new EventSource(url, { withCredentials: true });
    es.addEventListener("message", () => {
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
      qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
    });
    es.addEventListener("message_deleted", () => {
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
    });
    es.addEventListener("message_updated", () => {
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
    });
    es.onerror = () => es.close();
    return () => es.close();
  }, [channelId, me?.user, qc]);

  // SSE subscription for WebRTC room invites
  useEffect(() => {
    if (!me?.user) return;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const es = new EventSource(`${base}/api/webrtc/signal`, { withCredentials: true });
    es.addEventListener("signal", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data as string) as Record<string, unknown>;
        if (data.kind === "room-invite" && data.channelId === channelId) {
          setRoomInvite({ fromNickname: (data.fromNickname as string) ?? "Кто-то" });
        }
      } catch {}
    });
    es.onerror = () => {};
    return () => es.close();
  }, [channelId, me?.user]);

  // Mark read
  useEffect(() => {
    if (!channelId) return;
    markRead.mutate({ id: channelId }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetChatChannelQueryKey(channelId) });
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, messages?.length]);

  // Scroll to bottom
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages?.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const payload: any = { body };
    if (replyTo) {
      payload.replyToId = replyTo.id;
      payload.replyToBody = replyTo.body;
      payload.replyToNickname = replyTo.nickname;
    }
    send.mutate({ id: channelId, data: payload }, {
      onSuccess: () => {
        setText("");
        setReplyTo(null);
        qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
        qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
      },
      onError: (err: Error) => toast.error(err.message),
    });
  };

  const handleContextMenu = useCallback((e: React.MouseEvent | React.TouchEvent, msg: any) => {
    let x = 0, y = 0;
    if ("clientX" in e) { x = e.clientX; y = e.clientY; }
    else if (e.touches[0]) { x = e.touches[0].clientX; y = e.touches[0].clientY; }
    setCtxMenu({ x, y, msg });
  }, []);

  const handleDelete = async (msgId: number) => {
    try {
      const r = await fetch(`/api/chat/messages/${msgId}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка удаления");
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
    } catch (e: any) { toast.error(e.message); }
  };

  const handleEditStart = (msg: { id: number; body: string }) => {
    setEditingMsg(msg);
    setEditText(msg.body);
    setTimeout(() => editInputRef.current?.focus(), 50);
  };

  const handleEditSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingMsg || !editText.trim()) return;
    try {
      const r = await fetch(`/api/chat/messages/${editingMsg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: editText.trim() }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка редактирования");
      qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
      setEditingMsg(null);
      setEditText("");
    } catch (e: any) { toast.error(e.message); }
  };

  const toggleTorch = async () => {
    if (!videoStreamRef.current) return;
    const track = videoStreamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torchRef.current;
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      torchRef.current = next;
      setTorchOn(next);
    } catch { /* torch not supported */ }
  };

  if (!channel) {
    return <div className="flex-1 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  const callTarget = otherMember ? {
    id: otherMember.userId as number,
    nickname: channel.title ?? `Игрок ${otherMember.userId}`,
    avatarSlots: [] as any[],
    activeAvatarSlot: (otherMember.activeAvatarSlot as number) ?? 0,
  } : undefined;

  const headerSubtitle = channel.kind === "direct"
    ? (isOnline ? "в сети" : `был(а) ${formatLastSeen(lastSeenAt)}`)
    : `${channel.memberCount} участн.`;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="border-b-2 border-border px-3 md:px-4 py-3 flex items-center gap-2 md:gap-3 bg-card shrink-0">
        {onClose && (
          <button onClick={onClose} className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center -ml-1 hover:bg-muted rounded-xl transition-colors active:bg-muted" aria-label="Назад">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* Avatar with online dot — tappable → user profile */}
        {channel.kind === "direct" && otherMember && (
          <Link href={`/u/${otherMember.userId}`} className="relative shrink-0 block" title="Перейти к профилю">
            <UserAvatar nickname={channel.title} active={otherMember.activeAvatarSlot ?? 0} size={36} />
            <OnlineDot online={isOnline} />
          </Link>
        )}
        {channel.kind === "team" && (
          <div className="h-9 w-9 rounded-full bg-secondary/20 flex items-center justify-center shrink-0">
            <Users className="h-4 w-4 text-secondary" />
          </div>
        )}
        {channel.kind === "quest" && (
          <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
            <MapPin className="h-4 w-4 text-primary" />
          </div>
        )}
        {channel.kind === "group" && (
          <div className="h-9 w-9 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
            <Users className="h-4 w-4 text-blue-400" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {channel.kind === "direct" && otherMember ? (
              <Link href={`/u/${otherMember.userId}`} className="font-black uppercase text-sm md:text-base truncate hover:text-primary transition-colors">
                {channel.title}
              </Link>
            ) : (
              <h2 className="font-black uppercase text-sm md:text-base truncate">{channel.title}</h2>
            )}
            <ChannelKindBadge kind={channel.kind} />
          </div>
          <p className={cn("text-[10px] font-mono", isOnline && channel.kind === "direct" ? "text-green-500" : "text-muted-foreground")}>
            {headerSubtitle}
            {channel.kind === "quest" && channel.questId && (
              <> · <Link href={`/quests/${channel.questId}`} className="text-primary hover:underline">открыть квест</Link></>
            )}
          </p>
        </div>

        {me?.user && channel.kind === "direct" && callTarget && (
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => { setCallType("audio"); setCallOpen(true); }} className="p-2 rounded-xl hover:bg-muted/60 transition-colors" title="Аудиозвонок">
              <Phone className="h-4 w-4" />
            </button>
            <button onClick={() => { setCallType("video"); setCallOpen(true); }} className="p-2 rounded-xl hover:bg-muted/60 transition-colors" title="Видеозвонок">
              <Video className="h-4 w-4" />
            </button>
          </div>
        )}
        {me?.user && channel.kind !== "direct" && (
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => { setGroupCallType("audio"); setGroupCallOpen(true); }} className="p-2 rounded-xl hover:bg-muted/60 transition-colors" title="Голосовой групповой звонок">
              <Phone className="h-4 w-4" />
            </button>
            <button onClick={() => { setGroupCallType("video"); setGroupCallOpen(true); }} className="p-2 rounded-xl hover:bg-muted/60 transition-colors" title="Видеогрупповой звонок">
              <Video className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Chat actions menu (mobile: ⋮ button) */}
        <ChatHeaderMenu channel={channel} onClose={onClose} />
      </div>

      {/* Call overlay */}
      {callOpen && me?.user && callTarget && (
        <WebRTCCall
          currentUser={{ id: me.user.id, nickname: me.user.nickname, avatarSlots: me.user.avatarSlots, activeAvatarSlot: me.user.activeAvatarSlot ?? 0 }}
          initialTarget={callTarget}
          onClose={() => setCallOpen(false)}
          initialCallType={callType}
          channelId={channelId}
        />
      )}

      {/* Group Call overlay */}
      <AnimatePresence>
        {groupCallOpen && me?.user && (
          <GroupCall
            channelId={channelId}
            channelTitle={channel.title ?? "Групповой звонок"}
            currentUser={{ userId: me.user.id, nickname: me.user.nickname, avatarSlots: me.user.avatarSlots, activeAvatarSlot: me.user.activeAvatarSlot ?? 0 }}
            callType={groupCallType}
            onClose={() => { setGroupCallOpen(false); setRoomInvite(null); }}
          />
        )}
      </AnimatePresence>

      {/* Room invite banner */}
      <AnimatePresence>
        {roomInvite && !groupCallOpen && (
          <GroupCallInviteBanner
            channelId={channelId}
            fromNickname={roomInvite.fromNickname}
            onJoin={() => { setGroupCallType("audio"); setGroupCallOpen(true); setRoomInvite(null); }}
            onDismiss={() => setRoomInvite(null)}
          />
        )}
      </AnimatePresence>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-2 md:px-4 py-4 space-y-2">
        {(messages ?? []).map((m) => (
          <MessageBubble
            key={m.id}
            m={m as any}
            mine={m.userId === myId}
            profanityFilter={profanityFilter}
            onContextMenu={handleContextMenu}
          />
        ))}
        {(messages ?? []).length === 0 && (
          <div className="flex flex-col items-center justify-center text-muted-foreground py-16">
            <MessageSquare className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm opacity-60">Сообщений пока нет — напишите первым.</p>
          </div>
        )}
      </div>

      {/* Reply bar */}
      <AnimatePresence>
        {replyTo && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-2 px-3 py-2 border-t-2 border-border bg-muted/30 shrink-0"
          >
            <CornerUpLeft className="h-4 w-4 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-mono font-bold text-primary">{replyTo.nickname}</div>
              <div className="text-xs text-muted-foreground truncate">{replyTo.body}</div>
            </div>
            <button onClick={() => setReplyTo(null)} className="p-1 hover:bg-muted rounded-lg" aria-label="Отмена">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit bar */}
      <AnimatePresence>
        {editingMsg && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-2 px-3 py-2 border-t-2 border-border bg-primary/5 shrink-0"
          >
            <Pencil className="h-4 w-4 text-primary shrink-0" />
            <div className="text-[10px] font-mono font-bold text-primary flex-shrink-0">Редактирование</div>
            <div className="text-xs text-muted-foreground truncate flex-1">{editingMsg.body}</div>
            <button onClick={() => { setEditingMsg(null); setEditText(""); }} className="p-1 hover:bg-muted rounded-lg" aria-label="Отмена">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input */}
      <div className="border-t-2 border-border bg-card shrink-0 safe-bottom">
        {/* Voice recording bar */}
        <AnimatePresence>
          {recording && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-3 px-4 py-2 bg-destructive/5 border-b border-destructive/20"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-destructive animate-pulse shrink-0" />
              <div className="flex items-end gap-px flex-1" style={{ height: 20 }}>
                {Array.from({ length: 20 }, (_, i) => (
                  <motion.div
                    key={i}
                    className="flex-1 rounded-full bg-destructive/60"
                    animate={{ height: [`${20 + (i % 3) * 25}%`, `${60 + (i % 5) * 20}%`, `${20 + (i % 3) * 25}%`] }}
                    transition={{ duration: 0.8 + (i % 4) * 0.2, repeat: Infinity, ease: "easeInOut", delay: i * 0.05 }}
                  />
                ))}
              </div>
              <span className="text-sm font-mono font-bold text-destructive tabular-nums shrink-0">{Math.floor(recDuration / 60)}:{String(recDuration % 60).padStart(2, "0")}</span>
              <button onClick={stopRecording} className="h-8 w-8 rounded-full bg-destructive flex items-center justify-center shrink-0 hover:bg-destructive/80 transition-colors">
                <StopCircle className="h-4 w-4 text-white" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Video note recording — fullscreen Telegram-style overlay */}
        <AnimatePresence>
          {videoRecording && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-50 flex flex-col items-center justify-center"
              style={{ background: "rgba(0,0,0,0.92)" }}
            >
                      {/* Full-screen blurred background from camera */}
              <video
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                style={{ filter: "blur(22px)", transform: "scale(1.15) translateZ(0)", opacity: 0.55, willChange: "transform" }}
                ref={(el) => { videoBgRef.current[0] = el; }}
                muted playsInline
              />
              <div className="absolute inset-0 bg-black/40 pointer-events-none" />

              {/* Circle video preview — centered */}
              <div className="relative z-10 mb-8" style={{ width: 260, height: 260 }}>
                {/* Blurred bg ring */}
                <video
                  className="absolute inset-0 w-full h-full object-cover rounded-full pointer-events-none"
                  style={{ filter: "blur(14px)", transform: "scale(1.15) translateZ(0)", opacity: 0.55, willChange: "transform" }}
                  ref={(el) => { videoBgRef.current[1] = el; }}
                  muted playsInline
                />
                {/* Circle-clipped live camera */}
                <div className="absolute inset-0 rounded-full overflow-hidden">
                  <video
                    ref={(el) => { videoPreviewRef.current = el; }}
                    className={cn("w-full h-full object-cover", facingModeState === "user" && "-scale-x-100")}
                    muted playsInline
                  />
                </div>
                {/* Circular countdown progress ring */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 260 260">
                  <circle
                    ref={videoRingRef}
                    cx="130" cy="130" r="124"
                    fill="none"
                    stroke="hsl(var(--destructive))"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 124}`}
                    strokeDashoffset={`${2 * Math.PI * 124}`}
                    transform="rotate(-90 130 130)"
                  />
                </svg>
                {/* REC dot */}
                <span className="absolute top-2 right-2 h-7 w-7 rounded-full bg-destructive flex items-center justify-center z-10 shadow-lg">
                  <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
                </span>
              </div>

              {/* Timer */}
              <p ref={videoTimerTextRef} className="relative z-10 text-white text-2xl font-mono font-bold mb-8 tabular-nums drop-shadow-lg">
                0:00 / 1:00
              </p>

              {/* Controls row */}
              <div className="relative z-10 flex items-center gap-6">
                {/* Torch */}
                <button
                  type="button"
                  onClick={() => void toggleTorch()}
                  disabled={facingModeState === "user"}
                  className={cn(
                    "h-14 w-14 rounded-full flex items-center justify-center transition-colors shadow-lg",
                    torchOn ? "bg-yellow-400 text-black" : "bg-white/15 text-white hover:bg-white/25",
                    facingModeState === "user" && "opacity-30 cursor-not-allowed",
                  )}
                  title={facingModeState === "user" ? "Фонарик (только с задней камеры)" : "Фонарик"}
                >
                  {torchOn ? <Zap className="h-6 w-6" /> : <ZapOff className="h-6 w-6" />}
                </button>

                {/* Stop / send */}
                <button
                  type="button"
                  onClick={stopVideoNote}
                  className="h-20 w-20 rounded-full bg-destructive flex items-center justify-center shadow-xl hover:bg-destructive/80 transition-colors"
                >
                  <StopCircle className="h-9 w-9 text-white" />
                </button>

                {/* Flip camera */}
                <button
                  type="button"
                  onClick={flipCamera}
                  className="h-14 w-14 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors shadow-lg"
                  title="Перевернуть камеру"
                >
                  <SwitchCamera className="h-6 w-6" />
                </button>
              </div>

              {/* Cancel hint */}
              <button
                type="button"
                onClick={() => {
                  videoRecorderRef.current?.stop();
                  videoRecorderRef.current = null;
                  if (videoTimerRef.current) { clearInterval(videoTimerRef.current); videoTimerRef.current = null; }
                  if (videoStreamRef.current) { videoStreamRef.current.getTracks().forEach((t) => t.stop()); videoStreamRef.current = null; }
                  if (videoPreviewRef.current) videoPreviewRef.current.srcObject = null;
                  videoChunksRef.current = [];
                  setVideoRecording(false);
                }}
                className="relative z-10 mt-6 text-white/50 text-sm font-mono hover:text-white/80 transition-colors"
              >
                Отмена (не отправлять)
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <form
          onSubmit={editingMsg ? handleEditSubmit : handleSend}
          className="px-2 md:px-3 py-2 md:py-2.5 flex items-center gap-1.5 md:gap-2"
        >
          {!editingMsg && (
            <>
              <ShareDialog channelId={channelId} onSent={() => {
                qc.invalidateQueries({ queryKey: getListChatMessagesQueryKey(channelId) });
                qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
              }} />
              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageSelect(e)} />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageUploading || recording || videoRecording}
                className="p-2.5 rounded-full hover:bg-muted/60 transition-colors disabled:opacity-40 shrink-0"
                title="Фото"
              >
                {imageUploading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <ImageIcon className="h-5 w-5 text-muted-foreground" />}
              </button>
            </>
          )}

          {editingMsg ? (
            <Input
              ref={editInputRef}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              placeholder="Редактировать сообщение..."
              className="rounded-full border-2 h-11 flex-1 bg-primary/5 border-primary/40 focus-visible:ring-0 focus-visible:border-primary px-4 text-sm min-w-0"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleEditSubmit(); } if (e.key === "Escape") { setEditingMsg(null); setEditText(""); } }}
            />
          ) : (
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={recording ? "Записываю голосовое..." : videoRecording ? "Записываю кружочек..." : "Сообщение..."}
              className="rounded-full border-2 h-11 flex-1 bg-muted/30 focus-visible:ring-0 focus-visible:border-primary px-4 text-sm min-w-0"
              disabled={recording || videoRecording}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(e as any); } }}
            />
          )}

          {/* Send OR mic OR camera */}
          {editingMsg ? (
            <Button type="submit" className="rounded-full h-11 w-11 p-0 shrink-0 bg-primary">
              <Check className="h-4 w-4" />
            </Button>
          ) : text.trim() ? (
            <Button type="submit" disabled={send.isPending} className="rounded-full h-11 w-11 p-0 shrink-0">
              <Send className="h-4 w-4" />
            </Button>
          ) : (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void startVideoNote()}
                disabled={imageUploading || recording || videoRecording}
                className="h-10 w-10 rounded-full bg-secondary/10 hover:bg-secondary/20 flex items-center justify-center transition-colors disabled:opacity-40"
                title="Видео-кружочек"
              >
                <Camera className="h-4 w-4 text-secondary" />
              </button>
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={imageUploading || recording || videoRecording}
                className="h-11 w-11 rounded-full bg-primary/10 hover:bg-primary/20 flex items-center justify-center transition-colors disabled:opacity-40"
                title="Голосовое"
              >
                <Mic className="h-5 w-5 text-primary" />
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Context menu */}
      <AnimatePresence>
        {ctxMenu && (
          <ContextMenu
            x={ctxMenu.x}
            y={ctxMenu.y}
            mine={ctxMenu.msg.userId === myId}
            onDelete={() => handleDelete(ctxMenu.msg.id)}
            onForward={() => setForwardMsgId(ctxMenu.msg.id)}
            onReply={() => setReplyTo({ id: ctxMenu.msg.id, body: ctxMenu.msg.body ?? "", nickname: ctxMenu.msg.authorNickname ?? "?" })}
            onCopy={() => { navigator.clipboard.writeText(ctxMenu.msg.body ?? ""); toast.success("Скопировано"); }}
            onEdit={() => handleEditStart({ id: ctxMenu.msg.id, body: ctxMenu.msg.body ?? "" })}
            onClose={() => setCtxMenu(null)}
          />
        )}
      </AnimatePresence>

      {/* Forward dialog */}
      {forwardMsgId !== null && (
        <ForwardDialog
          messageId={forwardMsgId}
          currentChannelId={channelId}
          channels={allChannels}
          onDone={() => setForwardMsgId(null)}
        />
      )}
    </div>
  );
}

// ─── ChannelListItem ──────────────────────────────────────────────────────────

function ChannelListItem({
  c, active, myId, onClick, onDeleteMe, onDeleteAll,
}: {
  c: ChatChannel;
  active: boolean;
  myId: number | undefined;
  onClick: () => void;
  onDeleteMe: () => void;
  onDeleteAll: () => void;
}) {
  const otherMember = c.kind === "direct" ? c.members?.find((m: any) => m.userId !== myId) : undefined;
  const { isOnline } = useOnlineStatus(c.kind === "direct" ? otherMember?.userId : undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastMsgPreview = c.lastMessage
    ? (c.lastMessage.body || (c.lastMessage.attachment?.kind === "quest_link" ? "📍 Квест" : c.lastMessage.attachment?.kind === "team_invite" ? "👥 Команда" : "Вложение"))
    : "Нет сообщений";

  const startLongPress = () => {
    longPressTimer.current = setTimeout(() => setMenuOpen(true), 500);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  };

  return (
    <div
      className={cn(
        "relative w-full text-left border-b border-border/50",
        active && "bg-primary/10 border-l-2 border-l-primary",
      )}
      onContextMenu={(e) => { e.preventDefault(); setMenuOpen(true); }}
    >
      <button
        onClick={onClick}
        onMouseDown={startLongPress}
        onMouseUp={cancelLongPress}
        onMouseLeave={cancelLongPress}
        onTouchStart={startLongPress}
        onTouchEnd={cancelLongPress}
        onTouchCancel={cancelLongPress}
        className="w-full text-left px-3 py-2.5 hover:bg-muted/40 flex gap-3 items-center transition-colors"
      >
        <div className="relative shrink-0">
          {c.kind === "direct" ? (
            <>
              <UserAvatar nickname={c.title} active={otherMember?.activeAvatarSlot ?? 0} size={44} />
              <OnlineDot online={isOnline} />
            </>
          ) : c.kind === "team" ? (
            <div className="h-11 w-11 rounded-full bg-secondary/20 border-2 border-secondary flex items-center justify-center">
              <Users className="h-5 w-5 text-secondary" />
            </div>
          ) : c.kind === "quest" ? (
            <div className="h-11 w-11 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center">
              <MapPin className="h-5 w-5 text-primary" />
            </div>
          ) : c.kind === "group" ? (
            <div className="h-11 w-11 rounded-full bg-blue-500/20 border-2 border-blue-500/50 flex items-center justify-center">
              <Users className="h-5 w-5 text-blue-400" />
            </div>
          ) : (
            <div className="h-11 w-11 rounded-full bg-muted border-2 border-border flex items-center justify-center">
              <MessageSquare className="h-5 w-5" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 mb-0.5">
            <span className="font-bold text-sm truncate flex-1">{c.title}</span>
            {c.lastMessage?.createdAt && (
              <span className="text-[10px] font-mono text-muted-foreground shrink-0">{formatTime(c.lastMessage.createdAt)}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-muted-foreground truncate flex-1 leading-snug">{lastMsgPreview}</p>
            {c.unread > 0 && (
              <span className="bg-primary text-primary-foreground text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center shrink-0">
                {c.unread}
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Channel context menu */}
      <AnimatePresence>
        {menuOpen && (
          <ChannelContextMenu
            channel={c}
            onDeleteMe={onDeleteMe}
            onDeleteAll={onDeleteAll}
            onClose={() => setMenuOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── ChatPage ─────────────────────────────────────────────────────────────────

export default function ChatPage() {
  const [, setLocation] = useLocation();
  const { data: me, isLoading: meLoading } = useGetMe();
  const { data: channels, isLoading } = useListChatChannels({
    query: { enabled: !!me?.user, refetchInterval: 15000 },
  });
  const [activeId, setActiveId] = useState<number | null>(null);
  const qc = useQueryClient();

  usePing(!!me?.user);

  const handleDeleteChannel = async (channelId: number, scope: "me" | "all") => {
    try {
      const r = await fetch(`/api/chat/channels/${channelId}?scope=${scope}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Ошибка удаления");
      if (activeId === channelId) setActiveId(null);
      qc.invalidateQueries({ queryKey: getListChatChannelsQueryKey() });
      toast.success(scope === "all" ? "Чат удалён у обоих" : "Чат удалён у вас");
    } catch (e: any) { toast.error(e.message); }
  };

  useEffect(() => {
    if (!meLoading && !me?.user) setLocation("/login");
  }, [me, meLoading, setLocation]);

  useEffect(() => {
    if (!activeId && channels && channels.length > 0) setActiveId(channels[0].id);
  }, [channels, activeId]);

  const sortedChannels = useMemo(() => channels ?? [], [channels]);

  if (isLoading) {
    return (
      <div className="container max-w-screen-xl mx-auto py-12 px-4 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container max-w-screen-xl mx-auto py-2 md:py-6 px-0 md:px-4">
      {/* Page header — desktop only */}
      <div className="hidden md:flex items-center justify-between gap-4 mb-4 px-0">
        <div>
          <h1 className="text-4xl font-black uppercase">Чат</h1>
          <p className="text-muted-foreground font-mono text-xs">Сбор команд, обсуждение квестов, личные сообщения.</p>
        </div>
        <NewChannelDialog onCreated={(id) => setActiveId(id)} />
      </div>

      {/* Mobile header */}
      <div className={cn("flex md:hidden items-center justify-between px-4 py-3 border-b-2 border-border", activeId !== null && "hidden")}>
        <h1 className="text-2xl font-black uppercase">Чат</h1>
        <NewChannelDialog onCreated={(id) => setActiveId(id)} />
      </div>

      <div className="border-2 border-border bg-card grid md:grid-cols-[320px_1fr]"
        style={{ height: "calc(100dvh - 7rem)", maxHeight: "calc(100dvh - 5rem)" } as React.CSSProperties}>

        {/* Sidebar */}
        <aside className={cn(
          "border-r-2 border-border flex-col min-h-0 bg-card",
          activeId !== null ? "hidden md:flex" : "flex",
        )}>
          {/* Story circles (Telegram-style) */}
          <StoryCircles channels={sortedChannels} myId={me?.user?.id} onSelect={(id) => setActiveId(id)} />

          <div className="overflow-y-auto flex-1 overscroll-contain">
            {sortedChannels.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>Пока нет чатов.</p>
                <p className="text-xs mt-1">Нажмите «Новый», чтобы начать.</p>
              </div>
            ) : (
              <ul>
                {sortedChannels.map((c) => (
                  <li key={c.id}>
                    <ChannelListItem
                      c={c}
                      active={activeId === c.id}
                      myId={me?.user?.id}
                      onClick={() => setActiveId(c.id)}
                      onDeleteMe={() => void handleDeleteChannel(c.id, "me")}
                      onDeleteAll={() => void handleDeleteChannel(c.id, "all")}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Chat area */}
        <section className={cn(
          "flex flex-col min-h-0",
          activeId === null ? "hidden md:flex" : "flex",
        )}>
          {activeId !== null ? (
            <ChannelView channelId={activeId} onClose={() => setActiveId(null)} allChannels={sortedChannels} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="font-mono text-sm opacity-60">Выберите чат слева</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
