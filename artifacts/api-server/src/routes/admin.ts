import { Router, type IRouter } from "express";
import { eq, sql, desc, count, and, gte, like, or } from "drizzle-orm";
import {
  db,
  usersTable,
  questsTable,
  playSessionsTable,
  chatChannelsTable,
  chatMessagesTable,
} from "@workspace/db";
import { AdminSetRoleBody as SetRoleBody } from "@workspace/api-zod";
import { requireAuth, requireModerator } from "../lib/auth.ts";
import { userDto } from "../lib/quest-formatters.ts";

const router: IRouter = Router();

// All /admin/* routes require authentication + moderator role
router.use("/admin", requireAuth, requireModerator);

router.get("/admin/overview", async (req, res): Promise<void> => {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 6);

  const [
    [usersRow],
    [playersRow],
    [modsRow],
    [questsRow],
    [pubRow],
    [modQRow],
    [sessionsRow],
    [activeRow],
    [completionsRow],
    signupsRows,
    topAuthorsRows,
  ] = await Promise.all([
    db.select({ n: count() }).from(usersTable),
    db
      .select({ n: count() })
      .from(usersTable)
      .where(eq(usersTable.role, "player")),
    db
      .select({ n: count() })
      .from(usersTable)
      .where(eq(usersTable.role, "moderator")),
    db.select({ n: count() }).from(questsTable),
    db
      .select({ n: count() })
      .from(questsTable)
      .where(eq(questsTable.status, "published")),
    db
      .select({ n: count() })
      .from(questsTable)
      .where(eq(questsTable.status, "moderation")),
    db.select({ n: count() }).from(playSessionsTable),
    db
      .select({ n: count() })
      .from(playSessionsTable)
      .where(eq(playSessionsTable.status, "in_progress")),
    db
      .select({ n: count() })
      .from(playSessionsTable)
      .where(eq(playSessionsTable.status, "completed")),
    db
      .select({
        day: sql<string>`strftime('%Y-%m-%d', ${usersTable.createdAt})`,
        n: sql<number>`count(*)`,
      })
      .from(usersTable)
      .where(gte(usersTable.createdAt, since))
      .groupBy(sql`strftime('%Y-%m-%d', ${usersTable.createdAt})`),
    db
      .select({
        userId: questsTable.authorId,
        nickname: usersTable.nickname,
        n: sql<number>`count(*)`,
      })
      .from(questsTable)
      .innerJoin(usersTable, eq(usersTable.id, questsTable.authorId))
      .groupBy(questsTable.authorId, usersTable.nickname)
      .orderBy(desc(sql`count(*)`))
      .limit(5),
  ]);

  const signupsMap = new Map(signupsRows.map((r) => [r.day, Number(r.n)]));
  const signupsLast7d: Array<{ date: string; count: number }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    signupsLast7d.push({ date: key, count: signupsMap.get(key) ?? 0 });
  }

  res.json({
    users: Number(usersRow.n),
    players: Number(playersRow.n),
    moderators: Number(modsRow.n),
    quests: Number(questsRow.n),
    published: Number(pubRow.n),
    moderation: Number(modQRow.n),
    sessions: Number(sessionsRow.n),
    activeSessions: Number(activeRow.n),
    completions: Number(completionsRow.n),
    signupsLast7d,
    topAuthors: topAuthorsRows.map((r) => ({
      userId: r.userId,
      nickname: r.nickname,
      questCount: Number(r.n),
    })),
  });
});

router.get("/admin/users", async (req, res): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search : "";
  const where = search
    ? or(
        like(sql`lower(${usersTable.nickname})`, `%${search.toLowerCase()}%`),
        like(sql`lower(${usersTable.email})`, `%${search.toLowerCase()}%`),
      )
    : undefined;

  const rows = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      nickname: usersTable.nickname,
      role: usersTable.role,
      points: usersTable.points,
      completedCount: usersTable.completedCount,
      city: usersTable.city,
      avatarSlots: usersTable.avatarSlots,
      activeAvatarSlot: usersTable.activeAvatarSlot,
      createdAt: usersTable.createdAt,
      questCount: sql<number>`(select count(*) from ${questsTable} where ${questsTable.authorId} = ${usersTable.id})`,
    })
    .from(usersTable)
    .where(where as never)
    .orderBy(desc(usersTable.createdAt))
    .limit(200);

  res.json(
    rows.map((r) => ({
      ...r,
      questCount: Number(r.questCount),
      city: r.city ?? undefined,
      avatarSlots: r.avatarSlots ?? [],
      activeAvatarSlot: r.activeAvatarSlot ?? 0,
    })),
  );
});

router.get("/admin/chat-stats", async (req, res): Promise<void> => {
  const [[channelsRow], [messagesRow], byKindRows, recentRows] = await Promise.all([
    db.select({ n: count() }).from(chatChannelsTable),
    db.select({ n: count() }).from(chatMessagesTable).where(sql`${chatMessagesTable.deletedAt} is null`),
    db
      .select({ kind: chatChannelsTable.kind, n: count() })
      .from(chatChannelsTable)
      .groupBy(chatChannelsTable.kind),
    db
      .select({
        id: chatMessagesTable.id,
        body: chatMessagesTable.body,
        senderNickname: usersTable.nickname,
        channelTitle: chatChannelsTable.title,
        createdAt: chatMessagesTable.createdAt,
      })
      .from(chatMessagesTable)
      .innerJoin(usersTable, eq(usersTable.id, chatMessagesTable.userId))
      .innerJoin(chatChannelsTable, eq(chatChannelsTable.id, chatMessagesTable.channelId))
      .where(sql`${chatMessagesTable.deletedAt} is null`)
      .orderBy(desc(chatMessagesTable.createdAt))
      .limit(10),
  ]);

  const kindMap: Record<string, number> = {};
  for (const row of byKindRows) {
    kindMap[row.kind] = Number(row.n);
  }

  res.json({
    totalChannels: Number(channelsRow?.n ?? 0),
    totalMessages: Number(messagesRow?.n ?? 0),
    directChannels: kindMap["direct"] ?? 0,
    groupChannels: kindMap["group"] ?? 0,
    questChannels: kindMap["quest"] ?? 0,
    teamChannels: kindMap["team"] ?? 0,
    recentMessages: recentRows.map((r) => ({
      id: r.id,
      body: r.body ?? "",
      senderNickname: r.senderNickname,
      channelTitle: r.channelTitle ?? "—",
      createdAt: typeof r.createdAt === "string" ? r.createdAt : (r.createdAt as Date).toISOString(),
    })),
  });
});

router.post("/admin/users/:id/role", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Некорректный ID" });
    return;
  }
  const parsed = SetRoleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({ role: parsed.data.role })
    .where(eq(usersTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  res.json(userDto(updated));
});

export default router;
