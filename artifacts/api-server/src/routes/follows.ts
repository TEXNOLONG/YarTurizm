import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, userFollowsTable, usersTable } from "@workspace/db";
import { requireAuth } from "../lib/auth.ts";

const router: IRouter = Router();

router.get("/users/:id/follow", requireAuth, async (req, res): Promise<void> => {
  const followerId = req.user!.id;
  const followeeId = Number(req.params.id);
  if (followerId === followeeId) { res.json({ following: false }); return; }
  const rows = await db
    .select({ id: userFollowsTable.id })
    .from(userFollowsTable)
    .where(and(eq(userFollowsTable.followerId, followerId), eq(userFollowsTable.followeeId, followeeId)))
    .limit(1);
  res.json({ following: rows.length > 0 });
});

router.post("/users/:id/follow", requireAuth, async (req, res): Promise<void> => {
  const followerId = req.user!.id;
  const followeeId = Number(req.params.id);
  if (followerId === followeeId) { res.status(400).json({ error: "Нельзя подписаться на себя" }); return; }
  const [target] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, followeeId)).limit(1);
  if (!target) { res.status(404).json({ error: "Пользователь не найден" }); return; }
  await db.insert(userFollowsTable).values({ followerId, followeeId }).onConflictDoNothing();
  await db.update(usersTable).set({ points: sql`${usersTable.points} + 1` }).where(eq(usersTable.id, followeeId));
  res.json({ ok: true, following: true });
});

router.delete("/users/:id/follow", requireAuth, async (req, res): Promise<void> => {
  const followerId = req.user!.id;
  const followeeId = Number(req.params.id);
  await db.delete(userFollowsTable).where(
    and(eq(userFollowsTable.followerId, followerId), eq(userFollowsTable.followeeId, followeeId))
  );
  res.json({ ok: true, following: false });
});

router.get("/users/:id/followers", async (req, res): Promise<void> => {
  const followeeId = Number(req.params.id);
  const rows = await db
    .select({
      id: usersTable.id,
      nickname: usersTable.nickname,
      avatarSlots: usersTable.avatarSlots,
      activeAvatarSlot: usersTable.activeAvatarSlot,
      city: usersTable.city,
      points: usersTable.points,
    })
    .from(userFollowsTable)
    .innerJoin(usersTable, eq(userFollowsTable.followerId, usersTable.id))
    .where(eq(userFollowsTable.followeeId, followeeId))
    .orderBy(userFollowsTable.createdAt);
  res.json(rows);
});

router.get("/users/:id/following", async (req, res): Promise<void> => {
  const followerId = Number(req.params.id);
  const rows = await db
    .select({
      id: usersTable.id,
      nickname: usersTable.nickname,
      avatarSlots: usersTable.avatarSlots,
      activeAvatarSlot: usersTable.activeAvatarSlot,
      city: usersTable.city,
      points: usersTable.points,
    })
    .from(userFollowsTable)
    .innerJoin(usersTable, eq(userFollowsTable.followeeId, usersTable.id))
    .where(eq(userFollowsTable.followerId, followerId))
    .orderBy(userFollowsTable.createdAt);
  res.json(rows);
});

// Friends = mutual follows (A follows B AND B follows A)
router.get("/users/:id/friends", async (req, res): Promise<void> => {
  const userId = Number(req.params.id);
  // People this user follows
  const following = await db
    .select({ followeeId: userFollowsTable.followeeId })
    .from(userFollowsTable)
    .where(eq(userFollowsTable.followerId, userId));
  const followingIds = following.map((f) => f.followeeId);
  if (followingIds.length === 0) { res.json([]); return; }
  // Of those, who also follows userId back?
  const { inArray } = await import("drizzle-orm");
  const mutual = await db
    .select({ followerId: userFollowsTable.followerId })
    .from(userFollowsTable)
    .where(
      and(
        inArray(userFollowsTable.followerId, followingIds),
        eq(userFollowsTable.followeeId, userId),
      ),
    );
  const friendIds = mutual.map((m) => m.followerId);
  if (friendIds.length === 0) { res.json([]); return; }
  const friends = await db
    .select({
      id: usersTable.id,
      nickname: usersTable.nickname,
      avatarSlots: usersTable.avatarSlots,
      activeAvatarSlot: usersTable.activeAvatarSlot,
      city: usersTable.city,
      points: usersTable.points,
    })
    .from(usersTable)
    .where(inArray(usersTable.id, friendIds));
  res.json(friends);
});

router.get("/users/me/following-feed", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const offset = Number(req.query.offset ?? 0);
  const limit = Math.min(Number(req.query.limit ?? 20), 50);
  const following = await db
    .select({ followeeId: userFollowsTable.followeeId })
    .from(userFollowsTable)
    .where(eq(userFollowsTable.followerId, userId));
  const ids = following.map((f) => f.followeeId);
  if (ids.length === 0) { res.json([]); return; }
  const { inArray } = await import("drizzle-orm");
  const { wallPostsTable, wallVotesTable, wallReactionsTable, wallCommentsTable, questsTable } = await import("@workspace/db");
  const { desc } = await import("drizzle-orm");
  const posts = await db.select().from(wallPostsTable).where(inArray(wallPostsTable.userId, ids)).orderBy(desc(wallPostsTable.createdAt)).limit(limit).offset(offset);
  if (posts.length === 0) { res.json([]); return; }
  const postIds = posts.map((p) => p.id);
  const [authors, voteAgg, myVotes, commentCounts, reactions, myReactions] = await Promise.all([
    db.select({ id: usersTable.id, nickname: usersTable.nickname, avatarSlots: usersTable.avatarSlots, activeAvatarSlot: usersTable.activeAvatarSlot }).from(usersTable).where(inArray(usersTable.id, ids)),
    db.select({ postId: wallVotesTable.postId, likes: sql<number>`coalesce(sum(case when value=1 then 1 else 0 end),0)`, dislikes: sql<number>`coalesce(sum(case when value=-1 then 1 else 0 end),0)` }).from(wallVotesTable).where(inArray(wallVotesTable.postId, postIds)).groupBy(wallVotesTable.postId),
    db.select({ postId: wallVotesTable.postId, value: wallVotesTable.value }).from(wallVotesTable).where(and(inArray(wallVotesTable.postId, postIds), eq(wallVotesTable.userId, userId))),
    db.select({ postId: wallCommentsTable.postId, count: sql<number>`count(*)` }).from(wallCommentsTable).where(inArray(wallCommentsTable.postId, postIds)).groupBy(wallCommentsTable.postId),
    db.select({ postId: wallReactionsTable.postId, emoji: wallReactionsTable.emoji, count: sql<number>`count(*)` }).from(wallReactionsTable).where(inArray(wallReactionsTable.postId, postIds)).groupBy(wallReactionsTable.postId, wallReactionsTable.emoji),
    db.select({ postId: wallReactionsTable.postId, emoji: wallReactionsTable.emoji }).from(wallReactionsTable).where(and(inArray(wallReactionsTable.postId, postIds), eq(wallReactionsTable.userId, userId))),
  ]);
  const authorMap = new Map(authors.map((a) => [a.id, a]));
  const voteMap = new Map(voteAgg.map((v) => [v.postId, v]));
  const myVoteMap = new Map(myVotes.map((v) => [v.postId, v.value]));
  const commentMap = new Map(commentCounts.map((c) => [c.postId, c.count]));
  const myReactSet = new Set(myReactions.map((r) => `${r.postId}:${r.emoji}`));
  const reactByPost = new Map<number, { emoji: string; count: number; myReaction: boolean }[]>();
  for (const r of reactions) {
    const arr = reactByPost.get(r.postId) ?? [];
    arr.push({ emoji: r.emoji, count: r.count, myReaction: myReactSet.has(`${r.postId}:${r.emoji}`) });
    reactByPost.set(r.postId, arr);
  }
  const enriched = posts.map((p) => {
    const v = voteMap.get(p.id);
    const likes = v?.likes ?? 0;
    const dislikes = v?.dislikes ?? 0;
    return {
      ...p,
      author: authorMap.get(p.userId) ?? { id: p.userId, nickname: "?", avatarSlots: [], activeAvatarSlot: 0 },
      likes, dislikes, score: likes - dislikes, myVote: myVoteMap.get(p.id) ?? 0,
      commentCount: commentMap.get(p.id) ?? 0,
      reactions: reactByPost.get(p.id) ?? [],
      quest: null,
    };
  });
  res.json(enriched);
});

export default router;
