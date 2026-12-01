import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userSettingsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth.ts";

const router: IRouter = Router();

const DEFAULTS = {
  lastSeenVisibility: "everyone",
  profilePhotoVisibility: "everyone",
  callsVisibility: "everyone",
  messagesVisibility: "everyone",
  voiceMessagesVisibility: "everyone",
  forwardMessagesVisibility: "everyone",
  birthdayVisibility: "contacts",
  profanityFilter: true,
  notifyMessages: true,
  notifyCalls: true,
};

router.get("/settings", requireAuth, async (req, res): Promise<void> => {
  try {
    const [settings] = await db
      .select()
      .from(userSettingsTable)
      .where(eq(userSettingsTable.userId, req.user!.id))
      .limit(1);
    res.json(settings ?? { userId: req.user!.id, updatedAt: new Date(), ...DEFAULTS });
  } catch {
    res.json({ userId: req.user!.id, updatedAt: new Date(), ...DEFAULTS });
  }
});

router.patch("/settings", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const body = req.body as Record<string, unknown>;
  const allowedKeys = Object.keys(DEFAULTS);
  const updates: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  const [existing] = await db
    .select({ userId: userSettingsTable.userId })
    .from(userSettingsTable)
    .where(eq(userSettingsTable.userId, userId))
    .limit(1);

  let result;
  if (existing) {
    [result] = await db
      .update(userSettingsTable)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userSettingsTable.userId, userId))
      .returning();
  } else {
    [result] = await db
      .insert(userSettingsTable)
      .values({ userId, ...DEFAULTS, ...updates })
      .returning();
  }
  res.json(result);
});

export default router;
