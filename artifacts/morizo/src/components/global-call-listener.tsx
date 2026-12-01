import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Phone, PhoneOff, Video } from "lucide-react";
import { WebRTCCall } from "@/components/webrtc-call";
import { UserAvatar } from "@/components/avatar";
import { useCallSounds } from "@/hooks/use-call-sounds";

interface CallerInfo {
  id: number;
  nickname: string;
  callType: "audio" | "video";
  channelId?: number;
}

interface GlobalCallListenerProps {
  currentUser: {
    id: number;
    nickname: string;
    avatarSlots: any;
    activeAvatarSlot: number;
  };
}

export function GlobalCallListener({ currentUser }: GlobalCallListenerProps) {
  const [incomingCall, setIncomingCall] = useState<CallerInfo | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [callerUser, setCallerUser] = useState<CallerInfo | null>(null);
  const { startIncomingRing, stopRing, playDisconnect } = useCallSounds();

  const incomingCallRef = useRef<CallerInfo | null>(null);
  const callOpenRef = useRef(false);
  const pendingOfferRef = useRef<{ sdp: string; from: number } | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Keep a reference to the SSE so WebRTCCall can share it (avoids duplicate connections)
  const esRef = useRef<EventSource | null>(null);

  const resetBuffers = useCallback(() => {
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
  }, []);

  // Single SSE connection for the lifetime of the Layout
  useEffect(() => {
    const es = new EventSource("/api/webrtc/signal", { withCredentials: true });
    esRef.current = es;

    es.addEventListener("signal", (e: MessageEvent) => {
      let payload: Record<string, unknown>;
      try { payload = JSON.parse(e.data); } catch { return; }

      const kind = payload.kind as string;
      const from = payload.from as number;

      if (kind === "call-request") {
        if (callOpenRef.current) return;
        const caller: CallerInfo = {
          id: from,
          nickname: (payload.fromNickname as string) || `Игрок #${from}`,
          callType: (payload.callType as "audio" | "video") ?? "audio",
          channelId: payload.channelId as number | undefined,
        };
        incomingCallRef.current = caller;
        pendingOfferRef.current = null;
        pendingCandidatesRef.current = [];
        setIncomingCall(caller);
        startIncomingRing();

        if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
        ringTimerRef.current = setTimeout(() => {
          stopRing();
          setIncomingCall(null);
          incomingCallRef.current = null;
          resetBuffers();
        }, 35000);
      } else if (kind === "offer") {
        // Buffer offer until user accepts (or WebRTCCall's own handler takes over)
        if (!callOpenRef.current) {
          pendingOfferRef.current = { sdp: payload.sdp as string, from };
        }
      } else if (kind === "ice-candidate") {
        if (!callOpenRef.current) {
          pendingCandidatesRef.current.push(payload.candidate as RTCIceCandidateInit);
        }
      } else if (kind === "call-end" || kind === "call-reject") {
        if (!callOpenRef.current && incomingCallRef.current) {
          stopRing();
          playDisconnect();
          setIncomingCall(null);
          incomingCallRef.current = null;
          resetBuffers();
          if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
        }
      }
    });

    return () => {
      es.close();
      esRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAccept = useCallback(() => {
    const caller = incomingCallRef.current;
    if (!caller) return;
    if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    stopRing();
    setCallerUser(caller);
    setIncomingCall(null);
    incomingCallRef.current = null;
    // Mark as open so the SSE handler stops buffering (WebRTCCall takes over via shared SSE)
    callOpenRef.current = true;
    setCallOpen(true);
  }, [stopRing]);

  const handleReject = useCallback(async () => {
    const caller = incomingCallRef.current;
    if (!caller) return;
    if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    stopRing();
    playDisconnect();
    try {
      await fetch("/api/webrtc/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ kind: "call-reject", from: currentUser.id, to: caller.id }),
      });
    } catch {}
    setIncomingCall(null);
    incomingCallRef.current = null;
    resetBuffers();
  }, [currentUser.id, resetBuffers, stopRing, playDisconnect]);

  return (
    <>
      <AnimatePresence>
        {incomingCall && !callOpen && (
          <motion.div
            initial={{ opacity: 0, y: 80, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 80, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 350, damping: 30 }}
            className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-[100] w-80 bg-card border-2 border-primary shadow-[4px_4px_0px_0px_hsl(var(--primary))]"
          >
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <UserAvatar
                    nickname={incomingCall.nickname}
                    active={0}
                    size={52}
                    className="border-2 border-primary"
                  />
                  <motion.span
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ repeat: Infinity, duration: 1.2 }}
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center"
                  >
                    {incomingCall.callType === "video"
                      ? <Video className="h-2.5 w-2.5 text-white" />
                      : <Phone className="h-2.5 w-2.5 text-white" />}
                  </motion.span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-mono uppercase text-muted-foreground">
                    Входящий {incomingCall.callType === "video" ? "видеозвонок" : "звонок"}
                  </p>
                  <p className="font-black text-lg uppercase truncate">@{incomingCall.nickname}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <motion.span
                      animate={{ opacity: [1, 0.3, 1] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      className="h-1.5 w-1.5 rounded-full bg-primary"
                    />
                    <span className="text-[10px] font-mono text-primary">звонит…</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={handleAccept}
                  className="flex-1 bg-primary text-primary-foreground py-2.5 font-black uppercase text-sm flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors"
                >
                  <Phone className="h-4 w-4" /> Ответить
                </button>
                <button
                  onClick={() => void handleReject()}
                  className="flex-1 bg-destructive text-white py-2.5 font-black uppercase text-sm flex items-center justify-center gap-2 hover:bg-destructive/80 transition-colors"
                >
                  <PhoneOff className="h-4 w-4" /> Сбросить
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {callOpen && callerUser && (
        <WebRTCCall
          currentUser={currentUser}
          onClose={() => {
            callOpenRef.current = false;
            setCallOpen(false);
            setCallerUser(null);
            resetBuffers();
          }}
          initialCallType={callerUser.callType}
          channelId={callerUser.channelId}
          preloadedOffer={pendingOfferRef.current ?? undefined}
          preloadedCandidates={[...pendingCandidatesRef.current]}
          incomingCallerId={callerUser.id}
          signalSource={esRef.current}
          autoAccept={true}
        />
      )}
    </>
  );
}
