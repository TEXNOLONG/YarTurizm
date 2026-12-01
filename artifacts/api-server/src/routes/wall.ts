import { Router, type IRouter } from "express";
import { and, desc, eq, sql, inArray, or } from "drizzle-orm";
import {
  db,
  wallPostsTable,
  wallReactionsTable,
  wallCommentsTable,
  wallVotesTable,
  usersTable,
  questsTable,
} from "@workspace/db";
import { requireAuth } from "../lib/auth.ts";

const router: IRouter = Router();

type RawPost = typeof wallPostsTable.$inferSelect;

async function enrichPosts(posts: RawPost[], viewerId?: number) {
  if (posts.length === 0) return [];

  const postIds = posts.map((p) => p.id);
  const userIds = Array.from(new Set(posts.map((p) => p.userId)));
  const questIds = Array.from(
    new Set(posts.map((p) => p.questId).filter((q): q is number => q != null)),
  );

  const [authors, reactions, myReactions, commentCounts, voteAgg, myVotes, quests] =
    await Promise.all([
      db
        .select({
          id: usersTable.id,
          nickname: usersTable.nickname,
          avatarSlots: usersTable.avatarSlots,
          activeAvatarSlot: usersTable.activeAvatarSlot,
        })
        .from(usersTable)
        .where(inArray(usersTable.id, userIds)),
      db
        .select({
          postId: wallReactionsTable.postId,
          emoji: wallReactionsTable.emoji,
          count: sql<number>`count(*)`,
        })
        .from(wallReactionsTable)
        .where(inArray(wallReactionsTable.postId, postIds))
        .groupBy(wallReactionsTable.postId, wallReactionsTable.emoji),
      viewerId
        ? db
            .select({
              postId: wallReactionsTable.postId,
              emoji: wallReactionsTable.emoji,
            })
            .from(wallReactionsTable)
            .where(
              and(
                inArray(wallReactionsTable.postId, postIds),
                eq(wallReactionsTable.userId, viewerId),
              ),
            )
        : Promise.resolve([]),
      db
        .select({
          postId: wallCommentsTable.postId,
          count: sql<number>`count(*)`,
        })
        .from(wallCommentsTable)
        .where(inArray(wallCommentsTable.postId, postIds))
        .groupBy(wallCommentsTable.postId),
      db
        .select({
          postId: wallVotesTable.postId,
          likes: sql<number>`coalesce(sum(case when value = 1 then 1 else 0 end), 0)`,
          dislikes: sql<number>`coalesce(sum(case when value = -1 then 1 else 0 end), 0)`,
        })
        .from(wallVotesTable)
        .where(inArray(wallVotesTable.postId, postIds))
        .groupBy(wallVotesTable.postId),
      viewerId
        ? db
            .select({
              postId: wallVotesTable.postId,
              value: wallVotesTable.value,
            })
            .from(wallVotesTable)
            .where(
              and(
                inArray(wallVotesTable.postId, postIds),
                eq(wallVotesTable.userId, viewerId),
              ),
            )
        : Promise.resolve([]),
      questIds.length > 0
        ? db
            .select({
              id: questsTable.id,
              title: questsTable.title,
              city: questsTable.city,
              district: questsTable.district,
              coverUrl: questsTable.coverUrl,
              difficulty: questsTable.difficulty,
              durationMin: questsTable.durationMin,
              avgRating: questsTable.avgRating,
              completionCount: questsTable.completionCount,
              status: questsTable.status,
            })
            .from(questsTable)
            .where(inArray(questsTable.id, questIds))
        : Promise.resolve([]),
    ]);

  const authorById = new Map(authors.map((a) => [a.id, a]));
  const questById = new Map(quests.map((q) => [q.id, q]));
  const myReactSet = new Set(myReactions.map((r) => `${r.postId}:${r.emoji}`));
  const reactionsByPost = new Map<number, { emoji: string; count: number; myReaction: boolean }[]>();
  for (const r of reactions) {
    const arr = reactionsByPost.get(r.postId) ?? [];
    arr.push({
      emoji: r.emoji,
      count: r.count,
      myReaction: myReactSet.has(`${r.postId}:${r.emoji}`),
    });
    reactionsByPost.set(r.postId, arr);
  }
  const commentsByPost = new Map(commentCounts.map((c) => [c.postId, c.count]));
  const voteByPost = new Map(voteAgg.map((v) => [v.postId, v]));
  const myVoteByPost = new Map(myVotes.map((v) => [v.postId, v.value]));

  return posts.map((p) => {
    const author = authorById.get(p.userId) ?? {
      id: p.userId,
      nickname: "?",
      avatarSlots: [] as unknown,
      activeAvatarSlot: 0,
    };
    const v = voteByPost.get(p.id);
    const likes = v?.likes ?? 0;
    const dislikes = v?.dislikes ?? 0;
    const score = likes - dislikes;
    const myVote = myVoteByPost.get(p.id) ?? 0;
    return {
      id: p.id,
      userId: p.userId,
      kind: p.kind,
      questId: p.questId,
      body: p.body,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt,
      author,
      reactions: reactionsByPost.get(p.id) ?? [],
      commentCount: commentsByPost.get(p.id) ?? 0,
      likes,
      dislikes,
      score,
      myVote,
      quest: p.questId ? questById.get(p.questId) ?? null : null,
    };
  });
}

router.get("/wall/feed", async (req, res): Promise<void> => {
  const viewerId = (req as any).user?.id as number | undefined;
  const offset = Number(req.query.offset ?? 0);
  const limit = Math.min(Number(req.query.limit ?? 30), 50);
  const sortBy = String(req.query.sort ?? "new");
  const kind = req.query.kind as string | undefined;

  const orderExpr =
    sortBy === "top"
      ? sql`(
          coalesce((select sum(case when value = 1 then 1 else 0 end) from wall_votes where post_id = wall_posts.id), 0)
          - coalesce((select sum(case when value = -1 then 1 else 0 end) from wall_votes where post_id = wall_posts.id), 0)
        ) desc, wall_posts.created_at desc`
      : sql`wall_posts.created_at desc`;

  let whereExpr;
  if (kind === "quest") whereExpr = eq(wallPostsTable.kind, "quest");
  else if (kind === "wall") whereExpr = eq(wallPostsTable.kind, "wall");
  else whereExpr = or(eq(wallPostsTable.kind, "quest"), eq(wallPostsTable.kind, "wall"))!;

  const posts = await db
    .select()
    .from(wallPostsTable)
    .where(whereExpr)
    .orderBy(orderExpr)
    .limit(limit)
    .offset(offset);

  const enriched = await enrichPosts(posts, viewerId);
  res.json(enriched);
});

router.post("/wall/posts", requireAuth, async (req, res): Promise<void> => {
  const viewerId = req.user!.id;
  const body = ((req.body as any).body ?? "").trim();
  const imageUrl = (req.body as any).imageUrl ?? null;

  if (!body && !imageUrl) {
    res.status(400).json({ error: "Пост не может быть пустым" });
    return;
  }
  if (body.length > 2000) {
    res.status(400).json({ error: "Текст слишком длинный" });
    return;
  }

  const [post] = await db
    .insert(wallPostsTable)
    .values({ userId: viewerId, kind: "wall", body, imageUrl })
    .returning();

  const [enriched] = await enrichPosts([post], viewerId);
  res.status(201).json(enriched);
});

router.get("/wall/:userId/posts", async (req, res): Promise<void> => {
  const userId = Number(req.params.userId);
  const viewerId = (req as any).user?.id as number | undefined;
  const offset = Number(req.query.offset ?? 0);
  const limit = Math.min(Number(req.query.limit ?? 20), 50);

  const posts = await db
    .select()
    .from(wallPostsTable)
    .where(eq(wallPostsTable.userId, userId))
    .orderBy(desc(wallPostsTable.createdAt))
    .limit(limit)
    .offset(offset);

  const enriched = await enrichPosts(posts, viewerId);
  res.json(enriched);
});

router.post("/wall/:userId/posts", requireAuth, async (req, res): Promise<void> => {
  const viewerId = req.user!.id;
  const targetId = Number(req.params.userId);
  if (targetId !== viewerId) {
    res.status(403).json({ error: "Можно публиковать только на своей стене" });
    return;
  }
  const body = ((req.body as any).body ?? "").trim();
  const imageUrl = (req.body as any).imageUrl ?? null;

  if (!body && !imageUrl) {
    res.status(400).json({ error: "Пост не может быть пустым" });
    return;
  }
  if (body.length > 2000) {
    res.status(400).json({ error: "Текст слишком длинный" });
    return;
  }

  const [post] = await db
    .insert(wallPostsTable)
    .values({ userId: viewerId, kind: "wall", body, imageUrl })
    .returning();

  const [enriched] = await enrichPosts([post], viewerId);
  res.status(201).json(enriched);
});

router.delete("/wall/posts/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [post] = await db.select().from(wallPostsTable).where(eq(wallPostsTable.id, id)).limit(1);
  if (!post) { res.status(404).json({ error: "Пост не найден" }); return; }
  if (post.userId !== req.user!.id && req.user!.role !== "moderator") {
    res.status(403).json({ error: "Нет прав" }); return;
  }
  await db.delete(wallPostsTable).where(eq(wallPostsTable.id, id));
  res.json({ ok: true });
});

router.post("/wall/posts/:id/vote", requireAuth, async (req, res): Promise<void> => {
  const postId = Number(req.params.id);
  const userId = req.user!.id;
  const rawValue = (req.body as any)?.value;
  const value = rawValue === 1 || rawValue === -1 ? rawValue : 0;

  const [post] = await db
    .select({ id: wallPostsTable.id, userId: wallPostsTable.userId })
    .from(wallPostsTable)
    .where(eq(wallPostsTable.id, postId))
    .limit(1);
  if (!post) {
    res.status(404).json({ error: "Пост не найден" });
    return;
  }

  // Wrap vote + points update in a transaction to prevent inconsistent state
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(wallVotesTable)
      .where(and(eq(wallVotesTable.postId, postId), eq(wallVotesTable.userId, userId)))
      .limit(1);

    let xpDelta = 0;
    if (value === 0) {
      if (existing) {
        xpDelta = -existing.value;
        await tx.delete(wallVotesTable).where(eq(wallVotesTable.id, existing.id));
      }
    } else if (existing) {
      if (existing.value === value) {
        xpDelta = -value;
        await tx.delete(wallVotesTable).where(eq(wallVotesTable.id, existing.id));
      } else {
        xpDelta = value - existing.value;
        await tx
          .update(wallVotesTable)
          .set({ value })
          .where(eq(wallVotesTable.id, existing.id));
      }
    } else {
      xpDelta = value;
      await tx
        .insert(wallVotesTable)
        .values({ postId, userId, value })
        .onConflictDoNothing();
    }

    if (xpDelta !== 0 && post.userId !== userId) {
      await tx
        .update(usersTable)
        .set({ points: sql`${usersTable.points} + ${xpDelta * 2}` })
        .where(eq(usersTable.id, post.userId));
    }
  });

  const [agg] = await db
    .select({
      likes: sql<number>`coalesce(sum(case when value = 1 then 1 else 0 end), 0)`,
      dislikes: sql<number>`coalesce(sum(case when value = -1 then 1 else 0 end), 0)`,
    })
    .from(wallVotesTable)
    .where(eq(wallVotesTable.postId, postId));

  const [mine] = await db
    .select({ value: wallVotesTable.value })
    .from(wallVotesTable)
    .where(and(eq(wallVotesTable.postId, postId), eq(wallVotesTable.userId, userId)))
    .limit(1);

  const likes = agg?.likes ?? 0;
  const dislikes = agg?.dislikes ?? 0;
  res.json({
    likes,
    dislikes,
    score: likes - dislikes,
    myVote: mine?.value ?? 0,
  });
});

router.post("/wall/posts/:id/react", requireAuth, async (req, res): Promise<void> => {
  const postId = Number(req.params.id);
  const userId = req.user!.id;
  const emoji = ((req.body as any).emoji ?? "").trim();
  const VALID = ["❤️", "🔥", "👊", "😂", "🏙️", "⚡"];
  if (!VALID.includes(emoji)) { res.status(400).json({ error: "Недопустимый эмодзи" }); return; }

  const existing = await db
    .select({ id: wallReactionsTable.id })
    .from(wallReactionsTable)
    .where(and(eq(wallReactionsTable.postId, postId), eq(wallReactionsTable.userId, userId), eq(wallReactionsTable.emoji, emoji)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(wallReactionsTable).where(eq(wallReactionsTable.id, existing[0].id));
    res.json({ toggled: "off", emoji });
  } else {
    await db.insert(wallReactionsTable).values({ postId, userId, emoji }).onConflictDoNothing();
    res.json({ toggled: "on", emoji });
  }
});

router.get("/wall/posts/:id/comments", async (req, res): Promise<void> => {
  const postId = Number(req.params.id);
  const rows = await db
    .select({
      id: wallCommentsTable.id,
      body: wallCommentsTable.body,
      createdAt: wallCommentsTable.createdAt,
      userId: wallCommentsTable.userId,
      nickname: usersTable.nickname,
      activeAvatarSlot: usersTable.activeAvatarSlot,
      avatarSlots: usersTable.avatarSlots,
    })
    .from(wallCommentsTable)
    .innerJoin(usersTable, eq(wallCommentsTable.userId, usersTable.id))
    .where(eq(wallCommentsTable.postId, postId))
    .orderBy(wallCommentsTable.createdAt);
  res.json(rows);
});

router.post("/wall/posts/:id/comments", requireAuth, async (req, res): Promise<void> => {
  const postId = Number(req.params.id);
  const userId = req.user!.id;
  const body = ((req.body as any).body ?? "").trim();
  if (!body) { res.status(400).json({ error: "Комментарий пустой" }); return; }
  if (body.length > 500) { res.status(400).json({ error: "Комментарий слишком длинный" }); return; }

  const [comment] = await db
    .insert(wallCommentsTable)
    .values({ postId, userId, body })
    .returning();

  const [author] = await db.select({ nickname: usersTable.nickname, avatarSlots: usersTable.avatarSlots, activeAvatarSlot: usersTable.activeAvatarSlot }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  res.status(201).json({ ...comment, nickname: author?.nickname, avatarSlots: author?.avatarSlots ?? [], activeAvatarSlot: author?.activeAvatarSlot ?? 0 });
});

router.delete("/wall/comments/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [c] = await db.select().from(wallCommentsTable).where(eq(wallCommentsTable.id, id)).limit(1);
  if (!c) { res.status(404).json({ error: "Не найден" }); return; }
  if (c.userId !== req.user!.id && req.user!.role !== "moderator") { res.status(403).json({ error: "Нет прав" }); return; }
  await db.delete(wallCommentsTable).where(eq(wallCommentsTable.id, id));
  res.json({ ok: true });
});

export default router;
