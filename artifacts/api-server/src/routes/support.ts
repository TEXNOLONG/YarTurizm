import { Router, type Request, type Response } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { db, supportTicketsTable, usersTable } from "@workspace/db";
import { requireAuth, requireModerator } from "../lib/auth.js";

const router: Router = Router();

const createTicketSchema = z.object({
  subject: z.string().min(3, "Тема — минимум 3 символа").max(200),
  body: z.string().min(10, "Опишите проблему подробнее — минимум 10 символов").max(5000),
});

router.post("/support", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const parsed = createTicketSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "validation",
      message: parsed.error.issues[0]?.message ?? "Неверные данные",
    });
    return;
  }
  const { subject, body } = parsed.data;
  const [row] = await db
    .insert(supportTicketsTable)
    .values({ userId: req.user!.id, subject, body, status: "open" })
    .returning();
  res.status(201).json({ ticket: row });
});

router.get("/support/mine", requireAuth, async (req: Request, res: Response): Promise<void> => {
  const rows = await db
    .select()
    .from(supportTicketsTable)
    .where(eq(supportTicketsTable.userId, req.user!.id))
    .orderBy(desc(supportTicketsTable.createdAt))
    .limit(50);
  res.json({ tickets: rows });
});

router.get(
  "/admin/support",
  requireAuth,
  requireModerator,
  async (req: Request, res: Response): Promise<void> => {
    const status = String(req.query.status ?? "open");
    const rows = await db
      .select({
        ticket: supportTicketsTable,
        user: { id: usersTable.id, nickname: usersTable.nickname },
      })
      .from(supportTicketsTable)
      .leftJoin(usersTable, eq(usersTable.id, supportTicketsTable.userId))
      .where(status === "all" ? sql`1=1` : eq(supportTicketsTable.status, status))
      .orderBy(desc(supportTicketsTable.createdAt))
      .limit(200);
    res.json({ tickets: rows });
  },
);

router.post(
  "/admin/support/:id/resolve",
  requireAuth,
  requireModerator,
  async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    const action = String(req.body?.action ?? "resolved");
    const note = String(req.body?.note ?? "");
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "bad_id" });
      return;
    }
    const [ticket] = await db
      .select()
      .from(supportTicketsTable)
      .where(eq(supportTicketsTable.id, id))
      .limit(1);
    if (!ticket) {
      res.status(404).json({ error: "not_found", message: "Обращение не найдено" });
      return;
    }
    await db
      .update(supportTicketsTable)
      .set({
        status: action === "resolved" ? "resolved" : "closed",
        moderatorId: req.user!.id,
        moderatorNote: note || null,
        resolvedAt: new Date(),
      })
      .where(eq(supportTicketsTable.id, id));
    res.json({ ok: true });
  },
);

export default router;
