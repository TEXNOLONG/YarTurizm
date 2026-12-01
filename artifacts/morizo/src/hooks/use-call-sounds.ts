import { useRef, useCallback } from "react";

function getCtx(ref: React.MutableRefObject<AudioContext | null>): AudioContext {
  if (!ref.current || ref.current.state === "closed") {
    ref.current = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return ref.current;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  gain = 0.25,
  type: OscillatorType = "sine",
  startTime = ctx.currentTime,
) {
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g);
    g.connect(ctx.destination);
    osc.frequency.value = freq;
    osc.type = type;
    g.gain.setValueAtTime(gain, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  } catch {}
}

export function useCallSounds() {
  const ctxRef = useRef<AudioContext | null>(null);
  const ringerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopRing = useCallback(() => {
    if (ringerRef.current) {
      clearInterval(ringerRef.current);
      ringerRef.current = null;
    }
  }, []);

  const startIncomingRing = useCallback(() => {
    stopRing();
    const ring = () => {
      try {
        const ctx = getCtx(ctxRef);
        playTone(ctx, 440, 0.4, 0.3, "sine");
        playTone(ctx, 480, 0.4, 0.3, "sine", ctx.currentTime + 0.45);
      } catch {}
    };
    ring();
    ringerRef.current = setInterval(ring, 1600);
  }, [stopRing]);

  const startOutgoingRing = useCallback(() => {
    stopRing();
    const ring = () => {
      try {
        const ctx = getCtx(ctxRef);
        playTone(ctx, 425, 1.0, 0.2, "sine");
      } catch {}
    };
    ring();
    ringerRef.current = setInterval(ring, 3200);
  }, [stopRing]);

  const playConnect = useCallback(() => {
    stopRing();
    try {
      const ctx = getCtx(ctxRef);
      playTone(ctx, 523, 0.12, 0.3, "sine");
      playTone(ctx, 659, 0.12, 0.3, "sine", ctx.currentTime + 0.13);
      playTone(ctx, 784, 0.2, 0.3, "sine", ctx.currentTime + 0.27);
    } catch {}
  }, [stopRing]);

  const playDisconnect = useCallback(() => {
    stopRing();
    try {
      const ctx = getCtx(ctxRef);
      playTone(ctx, 440, 0.12, 0.3, "sine");
      playTone(ctx, 392, 0.12, 0.3, "sine", ctx.currentTime + 0.13);
      playTone(ctx, 349, 0.2, 0.3, "sine", ctx.currentTime + 0.27);
    } catch {}
  }, [stopRing]);

  return { startIncomingRing, startOutgoingRing, stopRing, playConnect, playDisconnect };
}
