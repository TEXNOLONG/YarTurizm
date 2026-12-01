import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCallSounds } from "@/hooks/use-call-sounds";
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/avatar";
import { toast } from "sonner";

type CallState =
  | "idle"
  | "calling"
  | "receiving"
  | "connected"
  | "ended";

type CallType = "audio" | "video";

interface CallUser {
  id: number;
  nickname: string;
  avatarSlots: any;
  activeAvatarSlot: number;
}

interface WebRTCCallProps {
  currentUser: CallUser;
  onClose: () => void;
  initialCallType?: CallType;
  initialTarget?: CallUser;
  channelId?: number;
  signalSource?: EventSource | null;
  preloadedOffer?: { sdp: string; from: number };
  preloadedCandidates?: RTCIceCandidateInit[];
  incomingCallerId?: number;
  autoAccept?: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
  {
    urls: "turn:openrelay.metered.ca:80",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
  {
    urls: "turn:openrelay.metered.ca:443",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
  {
    urls: "turn:openrelay.metered.ca:443?transport=tcp",
    username: "openrelayproject",
    credential: "openrelayproject",
  },
];

export function WebRTCCall({
  currentUser,
  onClose,
  initialCallType = "audio",
  initialTarget,
  channelId,
  signalSource,
  preloadedOffer,
  preloadedCandidates = [],
  incomingCallerId,
  autoAccept = false,
}: WebRTCCallProps) {
  // isIncoming is true if we have a preloaded offer OR we know the caller's ID
  const isIncoming = !!preloadedOffer || !!incomingCallerId;
  const [callState, setCallState] = useState<CallState>(
    isIncoming ? "receiving" : initialTarget ? "calling" : "idle",
  );
  const [callType, setCallType] = useState<CallType>(initialCallType);
  const [remoteUser, setRemoteUser] = useState<CallUser | null>(
    incomingCallerId
      ? { id: incomingCallerId, nickname: `Игрок #${incomingCallerId}`, avatarSlots: [], activeAvatarSlot: 0 }
      : (initialTarget ?? null),
  );
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(initialCallType === "video");
  const [screenSharing, setScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const { startOutgoingRing, stopRing, playConnect, playDisconnect } = useCallSounds();
  const soundsRef = useRef({ startOutgoingRing, stopRing, playConnect, playDisconnect });
  soundsRef.current = { startOutgoingRing, stopRing, playConnect, playDisconnect };

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const signalEsRef = useRef<EventSource | null>(null);

  // Buffer for offer/ICE that arrive before acceptCall() is called
  const pendingOfferRef = useRef<{ sdp: string; from: number } | null>(
    preloadedOffer ? { sdp: preloadedOffer.sdp, from: preloadedOffer.from } : null,
  );
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([...preloadedCandidates]);

  // When autoAccept fires but offer hasn't arrived yet — buffer the stream and wait
  const waitingForOfferRef = useRef(false);
  const streamForLateOfferRef = useRef<MediaStream | null>(null);

  // Use refs for state inside event handlers to avoid stale closure issues
  const callStateRef = useRef<CallState>(isIncoming ? "receiving" : initialTarget ? "calling" : "idle");
  const setCallStateSynced = useCallback((s: CallState) => {
    callStateRef.current = s;
    setCallState(s);
  }, []);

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

  const cleanupCall = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (streamForLateOfferRef.current) {
      streamForLateOfferRef.current.getTracks().forEach((t) => t.stop());
      streamForLateOfferRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    waitingForOfferRef.current = false;
    streamForLateOfferRef.current = null;
    soundsRef.current.stopRing();
    soundsRef.current.playDisconnect();
    setCallStateSynced("ended");
    setScreenSharing(false);
  }, [setCallStateSynced]);

  const applyCodecPreferences = useCallback((pc: RTCPeerConnection, type: CallType) => {
    try {
      const transceivers = pc.getTransceivers();
      for (const transceiver of transceivers) {
        const kind = transceiver.sender.track?.kind;
        if (!kind) continue;
        if (kind === "audio") {
          const caps = RTCRtpSender.getCapabilities?.("audio");
          if (caps) {
            const preferred = caps.codecs.filter((c) => c.mimeType === "audio/opus");
            const rest = caps.codecs.filter((c) => c.mimeType !== "audio/opus");
            const ordered = [...preferred, ...rest];
            if (ordered.length) transceiver.setCodecPreferences(ordered);
          }
        } else if (kind === "video" && type === "video") {
          const caps = RTCRtpSender.getCapabilities?.("video");
          if (caps) {
            const vp9 = caps.codecs.filter((c) => c.mimeType === "video/VP9");
            const h264 = caps.codecs.filter((c) => c.mimeType === "video/H264");
            const rest = caps.codecs.filter((c) => c.mimeType !== "video/VP9" && c.mimeType !== "video/H264");
            const ordered = [...vp9, ...h264, ...rest];
            if (ordered.length) transceiver.setCodecPreferences(ordered);
          }
        }
      }
    } catch {}
  }, []);

  const getLocalStream = useCallback(async (video: boolean) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 48000 },
        video: video ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch {
      toast.error("Нет доступа к камере/микрофону");
      return null;
    }
  }, []);

  const createPeerConnection = useCallback(
    (targetId: number) => {
      if (pcRef.current) {
        pcRef.current.close();
      }
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      pc.onicecandidate = ({ candidate }) => {
        if (candidate) {
          void sendSignal({
            kind: "ice-candidate",
            candidate: candidate.toJSON(),
            to: targetId,
            from: currentUser.id,
          });
        }
      };

      pc.ontrack = ({ streams }) => {
        if (remoteVideoRef.current && streams[0]) {
          remoteVideoRef.current.srcObject = streams[0];
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          soundsRef.current.stopRing();
          soundsRef.current.playConnect();
          setCallStateSynced("connected");
          timerRef.current = setInterval(() => setCallDuration((d) => d + 1), 1000);
        } else if (
          pc.connectionState === "disconnected" ||
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          cleanupCall();
        }
      };

      return pc;
    },
    [currentUser.id, sendSignal, cleanupCall, setCallStateSynced],
  );

  // Extract offer processing so it can be called from both acceptCall and SSE handler
  const processOffer = useCallback(
    async (offer: { sdp: string; from: number }, stream: MediaStream) => {
      const pc = createPeerConnection(offer.from);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      await pc.setRemoteDescription(
        new RTCSessionDescription({ type: "offer", sdp: offer.sdp }),
      );

      // Flush any buffered ICE candidates
      for (const c of pendingCandidatesRef.current) {
        try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
      }
      pendingCandidatesRef.current = [];
      pendingOfferRef.current = null;

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal({
        kind: "answer",
        sdp: answer.sdp,
        to: offer.from,
        from: currentUser.id,
      });
    },
    [createPeerConnection, sendSignal, currentUser.id],
  );

  const startCall = useCallback(
    async (target: CallUser, type: CallType) => {
      const stream = await getLocalStream(type === "video");
      if (!stream) return;

      const pc = createPeerConnection(target.id);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      applyCodecPreferences(pc, type);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await sendSignal({
        kind: "call-request",
        from: currentUser.id,
        to: target.id,
        callType: type,
        channelId,
        fromNickname: currentUser.nickname,
      });

      await sendSignal({
        kind: "offer",
        sdp: offer.sdp,
        from: currentUser.id,
        to: target.id,
      });
    },
    [getLocalStream, createPeerConnection, sendSignal, applyCodecPreferences, currentUser.id, currentUser.nickname, channelId],
  );

  // Single persistent SSE listener — never recreated
  useEffect(() => {
    const es =
      signalSource ?? new EventSource("/api/webrtc/signal", { withCredentials: true });
    if (!signalSource) signalEsRef.current = es;

    const handleSignal = async (e: MessageEvent) => {
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(e.data) as Record<string, unknown>;
      } catch {
        return;
      }
      const kind = payload.kind as string;
      const from = payload.from as number;
      const currentStateNow = callStateRef.current;

      if (kind === "call-request" && currentStateNow === "idle") {
        setCallStateSynced("receiving");
        setCallType(payload.callType as CallType);
        setRemoteUser({
          id: from,
          nickname: (payload.fromNickname as string) ?? `Игрок #${from}`,
          avatarSlots: [],
          activeAvatarSlot: 0,
        });
      } else if (kind === "call-reject") {
        toast.error("Звонок отклонён");
        cleanupCall();
      } else if (kind === "call-end") {
        cleanupCall();
      } else if (kind === "offer") {
        if (currentStateNow === "receiving") {
          // Buffer the offer
          pendingOfferRef.current = { sdp: payload.sdp as string, from };
          // If acceptCall was already called but offer wasn't ready yet — process now
          if (waitingForOfferRef.current && streamForLateOfferRef.current) {
            waitingForOfferRef.current = false;
            const stream = streamForLateOfferRef.current;
            streamForLateOfferRef.current = null;
            localStreamRef.current = stream;
            if (localVideoRef.current) localVideoRef.current.srcObject = stream;
            void processOffer({ sdp: payload.sdp as string, from }, stream);
          }
        } else if (pcRef.current && pcRef.current.signalingState === "stable") {
          // Offer renegotiation while connected
          const pc = pcRef.current;
          await pc.setRemoteDescription(
            new RTCSessionDescription({ type: "offer", sdp: payload.sdp as string }),
          );
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal({ kind: "answer", sdp: answer.sdp, to: from, from: currentUser.id });
        }
      } else if (kind === "answer" && pcRef.current) {
        if (pcRef.current.signalingState === "have-local-offer") {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription({ type: "answer", sdp: payload.sdp as string }),
          );
          for (const c of pendingCandidatesRef.current) {
            try { await pcRef.current.addIceCandidate(new RTCIceCandidate(c)); } catch {}
          }
          pendingCandidatesRef.current = [];
        }
      } else if (kind === "ice-candidate") {
        const candidate = payload.candidate as RTCIceCandidateInit;
        if (pcRef.current && pcRef.current.remoteDescription) {
          try { await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
        } else {
          pendingCandidatesRef.current.push(candidate);
        }
      }
    };

    es.addEventListener("signal", handleSignal as EventListener);
    return () => {
      es.removeEventListener("signal", handleSignal as EventListener);
      if (!signalSource) {
        es.close();
        signalEsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally empty — never recreate

  // Outgoing call: start dialing
  useEffect(() => {
    if (initialTarget && callState === "calling") {
      soundsRef.current.startOutgoingRing();
      void startCall(initialTarget, initialCallType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // autoAccept: user already clicked "Ответить" in the global call popup
  useEffect(() => {
    if (autoAccept && isIncoming) {
      void acceptCall();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptCall = async () => {
    if (!remoteUser) return;

    const stream = await getLocalStream(callType === "video");
    if (!stream) return;

    await sendSignal({ kind: "call-accept", from: currentUser.id, to: remoteUser.id });

    const pendingOffer = pendingOfferRef.current;
    if (pendingOffer) {
      // Offer is already buffered — process immediately
      await processOffer(pendingOffer, stream);
    } else {
      // Offer hasn't arrived yet — store stream and wait for it via SSE handler
      streamForLateOfferRef.current = stream;
      waitingForOfferRef.current = true;
    }
  };

  const rejectCall = async () => {
    if (remoteUser) {
      await sendSignal({ kind: "call-reject", from: currentUser.id, to: remoteUser.id });
    }
    cleanupCall();
    onClose();
  };

  const endCall = async () => {
    if (remoteUser) {
      await sendSignal({ kind: "call-end", from: currentUser.id, to: remoteUser.id });
    }
    cleanupCall();
    onClose();
  };

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !micOn;
    });
    setMicOn((v) => !v);
  };

  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !camOn;
    });
    setCamOn((v) => !v);
  };

  const toggleScreen = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      const localTrack = localStreamRef.current?.getVideoTracks()[0];
      if (pcRef.current && localTrack) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
        if (sender) await sender.replaceTrack(localTrack);
      }
      setScreenSharing(false);
    } else {
      try {
        const screen = await (navigator.mediaDevices as any).getDisplayMedia({ video: true });
        screenStreamRef.current = screen;
        const screenTrack = screen.getVideoTracks()[0];
        const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === "video");
        if (sender && screenTrack) {
          await sender.replaceTrack(screenTrack);
          screenTrack.onended = () => { setScreenSharing(false); };
        }
        setScreenSharing(true);
      } catch {
        toast.error("Не удалось поделиться экраном");
      }
    }
  };

  const fmtDuration = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  // When autoAccept is true we skip the manual "Ответить" step — show connecting UI
  const isAutoAccepting = autoAccept && isIncoming && callState === "receiving";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      >
        <div className="relative w-full max-w-md mx-4 bg-card border-2 border-border">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <span className="font-black uppercase text-sm font-mono">
              {callType === "video" ? "Видеозвонок" : "Аудиозвонок"}
            </span>
            {callState === "connected" && (
              <span className="font-mono text-xs text-primary">
                {fmtDuration(callDuration)}
              </span>
            )}
            {callState !== "receiving" && callState !== "calling" && !isAutoAccepting && (
              <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="p-6 text-center space-y-4">
            {remoteUser && (
              <div className="flex flex-col items-center gap-3">
                <div className="relative">
                  <UserAvatar
                    slots={remoteUser.avatarSlots}
                    active={remoteUser.activeAvatarSlot}
                    nickname={remoteUser.nickname}
                    size={80}
                  />
                  {(callState === "calling" || isAutoAccepting) && (
                    <span className="absolute -bottom-1 -right-1 bg-primary text-white rounded-full p-1">
                      <Loader2 className="h-3 w-3 animate-spin" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-black text-xl">@{remoteUser.nickname}</p>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    {callState === "calling" && "Вызов…"}
                    {isAutoAccepting && "Подключение…"}
                    {callState === "receiving" && !isAutoAccepting && "Входящий звонок"}
                    {callState === "connected" && "Соединено"}
                    {callState === "ended" && "Звонок завершён"}
                  </p>
                </div>
              </div>
            )}

            {callType === "video" && (
              <div className="relative bg-black aspect-video border border-border overflow-hidden">
                <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
                <div className="absolute bottom-2 right-2 w-24 border border-border overflow-hidden bg-black">
                  <video ref={localVideoRef} autoPlay playsInline muted className="w-full object-cover" />
                </div>
                {screenSharing && (
                  <div className="absolute top-2 left-2 bg-primary/90 text-white text-[10px] font-mono px-2 py-0.5 flex items-center gap-1">
                    <Monitor className="h-3 w-3" /> Экран
                  </div>
                )}
              </div>
            )}

            {callState === "idle" && (
              <p className="text-muted-foreground text-sm font-mono">
                Ожидание входящего звонка…
              </p>
            )}
          </div>

          <div className="p-4 border-t border-border flex items-center justify-center gap-3">
            {callState === "connected" && (
              <>
                <button
                  onClick={toggleMic}
                  className={`p-3 border-2 transition-colors ${micOn ? "border-border bg-card hover:border-primary/50" : "border-destructive bg-destructive/10 text-destructive"}`}
                  title={micOn ? "Выключить микрофон" : "Включить микрофон"}
                >
                  {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </button>
                {callType === "video" && (
                  <>
                    <button
                      onClick={toggleCam}
                      className={`p-3 border-2 transition-colors ${camOn ? "border-border bg-card hover:border-primary/50" : "border-destructive bg-destructive/10 text-destructive"}`}
                      title={camOn ? "Выключить камеру" : "Включить камеру"}
                    >
                      {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => void toggleScreen()}
                      className={`p-3 border-2 transition-colors ${screenSharing ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}
                      title="Демонстрация экрана"
                    >
                      <Monitor className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => void endCall()}
                  className="p-3 bg-destructive text-white hover:bg-destructive/80 transition-colors"
                  title="Завершить"
                >
                  <PhoneOff className="h-4 w-4" />
                </button>
              </>
            )}

            {callState === "calling" && (
              <button
                onClick={() => void endCall()}
                className="p-3 bg-destructive text-white hover:bg-destructive/80 transition-colors"
              >
                <PhoneOff className="h-4 w-4" />
              </button>
            )}

            {/* Only show manual accept/reject when NOT in autoAccept mode */}
            {callState === "receiving" && !isAutoAccepting && (
              <>
                <button
                  onClick={() => void acceptCall()}
                  className="p-3 bg-primary text-white hover:bg-primary/80 transition-colors flex items-center gap-2"
                >
                  <Phone className="h-4 w-4" /> Ответить
                </button>
                <button
                  onClick={() => void rejectCall()}
                  className="p-3 bg-destructive text-white hover:bg-destructive/80 transition-colors"
                >
                  <PhoneOff className="h-4 w-4" />
                </button>
              </>
            )}

            {/* autoAccept mode: only allow ending the call */}
            {isAutoAccepting && (
              <button
                onClick={() => void endCall()}
                className="p-3 bg-destructive text-white hover:bg-destructive/80 transition-colors"
                title="Сбросить"
              >
                <PhoneOff className="h-4 w-4" />
              </button>
            )}

            {callState === "ended" && (
              <Button onClick={onClose} variant="outline" className="rounded-none font-bold">
                Закрыть
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
