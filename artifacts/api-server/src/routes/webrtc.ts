import { Router, type IRouter, type Response } from "express";
import { and, eq } from "drizzle-orm";
import { db, chatMembersTable } from "@workspace/db";
import { requireAuth } from "../lib/auth.ts";

const router: IRouter = Router();

type SignalPayload =
  | { kind: "offer"; sdp: string; from: number; to: number }
  | { kind: "answer"; sdp: string; from: number; to: number }
  | { kind: "ice-candidate"; candidate: unknown; from: number; to: number }
  | { kind: "call-request"; from: number; to: number; callType: "audio" | "video"; channelId: number }
  | { kind: "call-accept"; from: number; to: number }
  | { kind: "call-reject"; from: number; to: number }
  | { kind: "call-end"; from: number; to: number }
  | { kind: "room-offer"; sdp: string; from: number; to: number; channelId: number }
  | { kind: "room-answer"; sdp: string; from: number; to: number; channelId: number }
  | { kind: "room-ice"; candidate: unknown; from: number; to: number; channelId: number };

const userStreams = new Map<number, Set<Response>>();

type RoomMember = { userId: number; nickname: string; avatarSlots: unknown; activeAvatarSlot: number };
const callRooms = new Map<number, Map<number, RoomMember>>();

function publishToUser(userId: number, event: string, payload: unknown): void {
  const conns = userStreams.get(userId);
  if (!conns || conns.size === 0) return;
  const text = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of conns) {
    try { res.write(text); } catch {}
  }
}

router.get("/webrtc/signal", requireAuth, (req, res): void => {
  const userId = req.user!.id;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  res.write(`event: connected\ndata: ${JSON.stringify({ userId })}\n\n`);

  if (!userStreams.has(userId)) userStreams.set(userId, new Set());
  userStreams.get(userId)!.add(res);

  const heartbeat = setInterval(() => {
    try { res.write(":heartbeat\n\n"); } catch {}
  }, 20000);

  req.on("close", () => {
    clearInterval(heartbeat);
    userStreams.get(userId)?.delete(res);
    if (userStreams.get(userId)?.size === 0) userStreams.delete(userId);
    // Auto-leave any rooms
    for (const [channelId, room] of callRooms.entries()) {
      if (room.has(userId)) {
        room.delete(userId);
        if (room.size === 0) { callRooms.delete(channelId); }
        else {
          for (const m of room.values()) {
            publishToUser(m.userId, "signal", { kind: "room-member-left", channelId, userId });
          }
        }
      }
    }
  });
});

router.post("/webrtc/signal", requireAuth, async (req, res): Promise<void> => {
  const from = req.user!.id;
  const payload = req.body as SignalPayload;
  if (!payload || typeof payload !== "object") {
    res.status(400).json({ error: "Некорректный сигнал" });
    return;
  }
  const to = (payload as any).to as number;
  if (!to || typeof to !== "number") {
    res.status(400).json({ error: "Нет получателя" });
    return;
  }
  publishToUser(to, "signal", { ...payload, from });
  res.json({ ok: true });
});

router.get("/webrtc/online", requireAuth, (req, res): void => {
  const ids = Array.from(userStreams.keys());
  res.json({ online: ids });
});

// ─── Group Call Room ───────────────────────────────────────────────────────────

router.post("/webrtc/room/:channelId/join", requireAuth, async (req, res): Promise<void> => {
  const channelId = parseInt(req.params.channelId as string, 10);
  const userId = req.user!.id;
  const { nickname, avatarSlots, activeAvatarSlot } = req.body as RoomMember;

  if (!channelId) { res.status(400).json({ error: "Нет channelId" }); return; }

  // Verify channel membership
  const [isMember] = await db
    .select()
    .from(chatMembersTable)
    .where(and(eq(chatMembersTable.channelId, channelId), eq(chatMembersTable.userId, userId)))
    .limit(1);
  if (!isMember) { res.status(403).json({ error: "Нет доступа к каналу" }); return; }

  if (!callRooms.has(channelId)) callRooms.set(channelId, new Map());
  const room = callRooms.get(channelId)!;

  const existingMembers = Array.from(room.values()).filter((m) => m.userId !== userId);
  room.set(userId, { userId, nickname, avatarSlots, activeAvatarSlot });

  // Notify existing room members
  for (const m of existingMembers) {
    publishToUser(m.userId, "signal", {
      kind: "room-member-joined",
      channelId,
      member: { userId, nickname, avatarSlots, activeAvatarSlot },
    });
  }

  // If this is the first person joining, invite all channel members
  if (existingMembers.length === 0) {
    const channelMembers = await db
      .select()
      .from(chatMembersTable)
      .where(eq(chatMembersTable.channelId, channelId));
    for (const cm of channelMembers) {
      if (cm.userId !== userId) {
        publishToUser(cm.userId, "signal", {
          kind: "room-invite",
          channelId,
          fromId: userId,
          fromNickname: nickname,
        });
      }
    }
  }

  res.json({ members: existingMembers });
});

router.delete("/webrtc/room/:channelId", requireAuth, async (req, res): Promise<void> => {
  const channelId = parseInt(req.params.channelId as string, 10);
  const userId = req.user!.id;

  const room = callRooms.get(channelId);
  if (room) {
    room.delete(userId);
    if (room.size === 0) {
      callRooms.delete(channelId);
    } else {
      for (const m of room.values()) {
        publishToUser(m.userId, "signal", { kind: "room-member-left", channelId, userId });
      }
    }
  }
  res.json({ ok: true });
});

router.get("/webrtc/room/:channelId", requireAuth, async (req, res): Promise<void> => {
  const channelId = parseInt(req.params.channelId as string, 10);
  const room = callRooms.get(channelId);
  if (!room || room.size === 0) { res.json({ active: false, members: [] }); return; }
  res.json({ active: true, members: Array.from(room.values()) });
});

export default router;
export { publishToUser };
