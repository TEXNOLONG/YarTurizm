import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PhoneOff, Mic, MicOff, Video, VideoOff, Monitor, Users, Loader2, Phone } from "lucide-react";
import { UserAvatar } from "@/components/avatar";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
  { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
];

interface RoomMember {
  userId: number;
  nickname: string;
  avatarSlots: unknown;
  activeAvatarSlot: number;
}

interface GroupCallProps {
  channelId: number;
  channelTitle: string;
  currentUser: RoomMember;
  callType?: "audio" | "video";
  onClose: () => void;
}

interface PeerState {
  pc: RTCPeerConnection;
  stream: MediaStream | null;
  member: RoomMember;
}

export function GroupCall({ channelId, channelTitle, currentUser, callType = "audio", onClose }: GroupCallProps) {
  const [peers, setPeers] = useState<Map<number, PeerState>>(new Map());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(callType === "video");
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [duration, setDuration] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const peersRef = useRef<Map<number, PeerState>>(new Map());
  const signalEsRef = useRef<EventSource | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendSignal = useCallback(async (payload: Record<string, unknown>) => {
    try {
      await fetch("/api/webrtc/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
    } catch {}
  }, []);

  const createPeer = useCallback((member: RoomMember, initiator: boolean): RTCPeerConnection => {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    // Add local tracks
    localStreamRef.current?.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current!));

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        void sendSignal({
          kind: "room-ice",
          candidate: e.candidate.toJSON(),
          from: currentUser.userId,
          to: member.userId,
          channelId,
        });
      }
    };

    const remoteStream = new MediaStream();
    pc.ontrack = (e) => {
      remoteStream.addTrack(e.track);
      setPeers((prev) => {
        const next = new Map(prev);
        const existing = next.get(member.userId);
        if (existing) next.set(member.userId, { ...existing, stream: remoteStream });
        return next;
      });
    };

    if (initiator) {
      void (async () => {
        const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: callType === "video" });
        await pc.setLocalDescription(offer);
        await sendSignal({
          kind: "room-offer",
          sdp: offer.sdp,
          from: currentUser.userId,
          to: member.userId,
          channelId,
        });
      })();
    }

    return pc;
  }, [callType, channelId, currentUser.userId, sendSignal]);

  const addPeer = useCallback((member: RoomMember, initiator: boolean) => {
    if (peersRef.current.has(member.userId)) return;
    const pc = createPeer(member, initiator);
    const state: PeerState = { pc, stream: null, member };
    peersRef.current.set(member.userId, state);
    setPeers((prev) => new Map(prev).set(member.userId, state));
  }, [createPeer]);

  const removePeer = useCallback((userId: number) => {
    const peer = peersRef.current.get(userId);
    if (peer) { peer.pc.close(); }
    peersRef.current.delete(userId);
    setPeers((prev) => { const next = new Map(prev); next.delete(userId); return next; });
  }, []);

  const handleSignal = useCallback(async (data: Record<string, unknown>) => {
    const kind = data.kind as string;
    const fromId = data.from as number;

    if (kind === "room-member-joined") {
      const member = data.member as RoomMember;
      addPeer(member, true);
    } else if (kind === "room-member-left") {
      removePeer(fromId);
    } else if (kind === "room-offer") {
      let peer = peersRef.current.get(fromId);
      const memberInfo: RoomMember = { userId: fromId, nickname: `Игрок ${fromId}`, avatarSlots: [], activeAvatarSlot: 0 };
      if (!peer) {
        const pc = createPeer(memberInfo, false);
        const state: PeerState = { pc, stream: null, member: memberInfo };
        peersRef.current.set(fromId, state);
        setPeers((prev) => new Map(prev).set(fromId, state));
        peer = state;
      }
      await peer.pc.setRemoteDescription({ type: "offer", sdp: data.sdp as string });
      const answer = await peer.pc.createAnswer();
      await peer.pc.setLocalDescription(answer);
      await sendSignal({ kind: "room-answer", sdp: answer.sdp, from: currentUser.userId, to: fromId, channelId });
    } else if (kind === "room-answer") {
      const peer = peersRef.current.get(fromId);
      if (peer && peer.pc.signalingState !== "stable") {
        await peer.pc.setRemoteDescription({ type: "answer", sdp: data.sdp as string });
      }
    } else if (kind === "room-ice") {
      const peer = peersRef.current.get(fromId);
      if (peer && data.candidate) {
        try { await peer.pc.addIceCandidate(data.candidate as RTCIceCandidateInit); } catch {}
      }
    }
  }, [addPeer, removePeer, createPeer, sendSignal, channelId, currentUser.userId]);

  const joinRoom = useCallback(async () => {
    setJoining(true);
    try {
      const constraints: MediaStreamConstraints = {
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 48000 } as any,
        ...(callType === "video" ? { video: { width: 640, height: 480, frameRate: 30 } } : {}),
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;

      if (localVideoRef.current && callType === "video") {
        localVideoRef.current.srcObject = stream;
      }

      // Connect SSE if not already connected
      const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
      const es = new EventSource(`${base}/api/webrtc/signal`, { withCredentials: true });
      signalEsRef.current = es;
      es.addEventListener("signal", (e: MessageEvent) => {
        try { void handleSignal(JSON.parse(e.data) as Record<string, unknown>); } catch {}
      });

      // Join room on backend
      const r = await fetch(`/api/webrtc/room/${channelId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: currentUser.userId,
          nickname: currentUser.nickname,
          avatarSlots: currentUser.avatarSlots,
          activeAvatarSlot: currentUser.activeAvatarSlot,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Не удалось войти в комнату");
      const { members } = await r.json() as { members: RoomMember[] };

      // Create offers to all existing members
      for (const m of members) addPeer(m, true);

      setJoined(true);
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } catch (err: any) {
      toast.error(err.message ?? "Нет доступа к микрофону/камере");
    } finally {
      setJoining(false);
    }
  }, [callType, channelId, currentUser, addPeer, handleSignal]);

  const leaveRoom = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    signalEsRef.current?.close();
    for (const peer of peersRef.current.values()) peer.pc.close();
    peersRef.current.clear();
    setPeers(new Map());
    try {
      await fetch(`/api/webrtc/room/${channelId}`, { method: "DELETE", credentials: "include" });
    } catch {}
    onClose();
  }, [channelId, onClose]);

  // Auto-join on mount
  useEffect(() => { void joinRoom(); return () => { void leaveRoom(); }; }, []);

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !micOn; });
    setMicOn((v) => !v);
  };
  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach((t) => { t.enabled = !camOn; });
    setCamOn((v) => !v);
  };

  const fmtDuration = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  const allParticipants = [
    { userId: currentUser.userId, nickname: currentUser.nickname, avatarSlots: currentUser.avatarSlots, activeAvatarSlot: currentUser.activeAvatarSlot, stream: localStreamRef.current, isSelf: true },
    ...Array.from(peers.values()).map((p) => ({ ...p.member, stream: p.stream, isSelf: false })),
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="font-black text-white text-sm uppercase">{channelTitle}</p>
            <p className="text-[10px] font-mono text-white/50">
              {joined ? `${allParticipants.length} участн. · ${fmtDuration(duration)}` : "Подключение..."}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-mono text-primary uppercase">
          {callType === "video" ? "Видеозвонок" : "Аудиозвонок"}
        </span>
      </div>

      {/* Participants grid */}
      <div className="flex-1 p-4 overflow-y-auto">
        {joining && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
              <p className="text-white/60 font-mono text-sm">Подключение к групповому звонку...</p>
            </div>
          </div>
        )}
        {!joining && (
          <div className={cn(
            "grid gap-3 h-full",
            allParticipants.length === 1 ? "grid-cols-1" :
            allParticipants.length <= 2 ? "grid-cols-2" :
            allParticipants.length <= 4 ? "grid-cols-2" :
            "grid-cols-3",
          )}>
            {allParticipants.map((p) => (
              <ParticipantTile
                key={p.userId}
                userId={p.userId}
                nickname={p.nickname}
                avatarSlots={p.avatarSlots}
                activeAvatarSlot={p.activeAvatarSlot}
                stream={p.stream}
                isSelf={p.isSelf}
                callType={callType}
                selfRef={p.isSelf ? localVideoRef : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-4 py-5 border-t border-white/10 flex items-center justify-center gap-4">
        <button
          onClick={toggleMic}
          className={cn(
            "h-12 w-12 rounded-full flex items-center justify-center transition-colors border-2",
            micOn ? "border-white/20 bg-white/10 hover:bg-white/20 text-white" : "border-destructive bg-destructive/20 text-destructive",
          )}
          title={micOn ? "Выкл. микрофон" : "Вкл. микрофон"}
        >
          {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        </button>

        {callType === "video" && (
          <button
            onClick={toggleCam}
            className={cn(
              "h-12 w-12 rounded-full flex items-center justify-center transition-colors border-2",
              camOn ? "border-white/20 bg-white/10 hover:bg-white/20 text-white" : "border-destructive bg-destructive/20 text-destructive",
            )}
            title={camOn ? "Выкл. камеру" : "Вкл. камеру"}
          >
            {camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </button>
        )}

        <button
          onClick={() => void leaveRoom()}
          className="h-14 w-14 rounded-full bg-destructive flex items-center justify-center hover:bg-destructive/80 transition-colors"
          title="Покинуть звонок"
        >
          <PhoneOff className="h-6 w-6 text-white" />
        </button>
      </div>
    </motion.div>
  );
}

// ─── ParticipantTile ──────────────────────────────────────────────────────────

interface ParticipantTileProps {
  userId: number;
  nickname: string;
  avatarSlots: unknown;
  activeAvatarSlot: number;
  stream: MediaStream | null;
  isSelf: boolean;
  callType: "audio" | "video";
  selfRef?: React.RefObject<HTMLVideoElement | null>;
}

function ParticipantTile({ userId, nickname, avatarSlots, activeAvatarSlot, stream, isSelf, callType, selfRef }: ParticipantTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const ref = selfRef ?? videoRef;

  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream, ref]);

  return (
    <div className="relative bg-zinc-900 border border-white/10 rounded-lg overflow-hidden flex items-center justify-center" style={{ minHeight: 160 }}>
      {callType === "video" ? (
        <video
          ref={ref}
          autoPlay
          playsInline
          muted={isSelf}
          className={cn("w-full h-full object-cover", isSelf && "scale-x-[-1]")}
        />
      ) : (
        <div className="flex flex-col items-center gap-2 py-6">
          <UserAvatar nickname={nickname} active={activeAvatarSlot} size={64} />
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" style={{ animationDelay: "0.1s" }} />
            <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: "0.2s" }} />
          </div>
        </div>
      )}
      <div className="absolute bottom-2 left-2 bg-black/60 px-2 py-0.5 rounded-sm">
        <span className="text-[10px] font-mono text-white font-bold">
          {isSelf ? "Вы" : `@${nickname}`}
        </span>
      </div>
    </div>
  );
}

// ─── GroupCallInviteBanner ─────────────────────────────────────────────────────

interface GroupCallInviteBannerProps {
  channelId: number;
  fromNickname: string;
  onJoin: () => void;
  onDismiss: () => void;
}

export function GroupCallInviteBanner({ fromNickname, onJoin, onDismiss }: GroupCallInviteBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="mx-3 mb-2 p-3 bg-primary/15 border-2 border-primary/50 rounded-lg flex items-center gap-3"
    >
      <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
        <Phone className="h-4 w-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold">@{fromNickname} начал(а) групповой звонок</p>
        <p className="text-[10px] font-mono text-muted-foreground">Нажмите чтобы присоединиться</p>
      </div>
      <button onClick={onJoin} className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-bold uppercase rounded-sm hover:bg-primary/80 transition-colors shrink-0">
        Войти
      </button>
      <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
        <PhoneOff className="h-4 w-4" />
      </button>
    </motion.div>
  );
}
