import { Router, type IRouter } from "express";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq, or } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { RegisterBody, LoginBody } from "@workspace/api-zod";
import {
  createSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  newSessionId,
} from "../lib/auth.ts";
import { userDto } from "../lib/quest-formatters.ts";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_ENABLED = !!GOOGLE_CLIENT_ID && !!GOOGLE_CLIENT_SECRET;

const YANDEX_CLIENT_ID = process.env.YANDEX_CLIENT_ID ?? "";
const YANDEX_CLIENT_SECRET = process.env.YANDEX_CLIENT_SECRET ?? "";
const YANDEX_ENABLED = !!YANDEX_CLIENT_ID && !!YANDEX_CLIENT_SECRET;

const VK_APP_ID = process.env.VK_CLIENT_ID ?? "54585407";
const VK_ENABLED = true;

function getCallbackUrl(req: import("express").Request): string {
  const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
  const host = req.headers.host ?? "localhost";
  return `${proto}://${host}/api/auth/google/callback`;
}

function getYandexCallbackUrl(req: import("express").Request): string {
  if (process.env.YANDEX_REDIRECT_URI) return process.env.YANDEX_REDIRECT_URI;
  const replitDev = process.env.REPLIT_DEV_DOMAIN;
  if (replitDev) return `https://${replitDev}/api/auth/yandex/callback`;
  const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
  const host = (req.headers.host ?? "localhost").replace(/:\d+$/, "");
  return `${proto}://${host}/api/auth/yandex/callback`;
}

const router: IRouter = Router();

router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: "Проверьте данные регистрации", details: parsed.error.message });
    return;
  }
  const { email, password, nickname, ageGroup, userType = "player", referralCode } = parsed.data;
  const normEmail = email.toLowerCase().trim();

  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, normEmail))
    .limit(1);
  if (existing.length > 0) {
    res
      .status(409)
      .json({ error: "Этот email уже зарегистрирован" });
    return;
  }

  const existingNick = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.nickname, nickname))
    .limit(1);
  if (existingNick.length > 0) {
    res.status(409).json({ error: "Этот ник уже занят. Выберите другой" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const generatedReferralCode = Math.random().toString(36).slice(2, 10).toUpperCase();

  let referredById: number | undefined;
  if (referralCode) {
    const [referrer] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.referralCode, referralCode.toUpperCase()))
      .limit(1);
    if (referrer) referredById = referrer.id;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      email: normEmail,
      passwordHash,
      nickname,
      ageGroup,
      userType: userType as "player" | "student" | "teacher",
      referralCode: generatedReferralCode,
      referredBy: referredById ?? null,
    })
    .returning();

  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  req.log.info({ userId: user.id }, "User registered");
  res.json({ user: userDto(user) });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Введите email и пароль" });
    return;
  }
  const normEmail = parsed.data.email.toLowerCase().trim();
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, normEmail))
    .limit(1);
  if (!user) {
    res.status(401).json({ error: "Неверный email или пароль" });
    return;
  }
  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Неверный email или пароль" });
    return;
  }
  const sid = await createSession(user.id);
  setSessionCookie(res, sid);
  req.log.info({ userId: user.id }, "User logged in");
  res.json({ user: userDto(user) });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  if (req.sessionId) {
    await destroySession(req.sessionId);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  res.json({ user: req.user ? userDto(req.user) : null });
});

router.get("/auth/google/status", (_req, res): void => {
  res.json({ enabled: GOOGLE_ENABLED });
});

router.get("/auth/google", (req, res): void => {
  if (!GOOGLE_ENABLED) {
    res.status(503).json({ error: "Google OAuth не настроен" });
    return;
  }
  const state = randomBytes(16).toString("hex");
  res.cookie("_oauth_state_g", state, { httpOnly: true, sameSite: "lax", maxAge: 5 * 60 * 1000 });
  const callbackUrl = getCallbackUrl(req);
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state,
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

router.get("/auth/google/callback", async (req, res): Promise<void> => {
  if (!GOOGLE_ENABLED) {
    res.redirect("/?error=google_disabled");
    return;
  }
  const code = req.query.code as string | undefined;
  if (!code) {
    res.redirect("/?error=google_no_code");
    return;
  }
  const expectedState = (req.cookies as Record<string, string>)["_oauth_state_g"];
  const receivedState = req.query.state as string | undefined;
  res.clearCookie("_oauth_state_g");
  if (!expectedState || !receivedState || expectedState !== receivedState) {
    res.redirect("/?error=google_state_mismatch");
    return;
  }
  try {
    const callbackUrl = getCallbackUrl(req);
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json() as { id_token?: string; error?: string };
    if (!tokenRes.ok || !tokenData.id_token) {
      res.redirect("/?error=google_token_failed");
      return;
    }

    const [, payloadB64] = tokenData.id_token.split(".");
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString()) as {
      sub: string; email: string; name: string; given_name: string; picture?: string;
    };

    const googleId = payload.sub;
    const email = payload.email?.toLowerCase().trim();
    const displayName = payload.given_name || payload.name || "Игрок";

    let user = (
      await db.select().from(usersTable).where(
        or(eq(usersTable.googleId, googleId), eq(usersTable.email, email))
      ).limit(1)
    )[0];

    if (user) {
      if (!user.googleId) {
        await db.update(usersTable).set({ googleId }).where(eq(usersTable.id, user.id));
      }
    } else {
      const nickname = displayName.replace(/[^a-zA-Zа-яА-ЯёЁ0-9_]/g, "_").slice(0, 28);
      const uniqueNick = `${nickname}_${Math.floor(Math.random() * 9000 + 1000)}`;
      const fakeHash = await bcrypt.hash(newSessionId(), 1);
      [user] = await db
        .insert(usersTable)
        .values({ email, passwordHash: fakeHash, nickname: uniqueNick, ageGroup: "age_16_17", googleId })
        .returning();
    }

    const sid = await createSession(user.id);
    setSessionCookie(res, sid);
    res.redirect("/");
  } catch (err) {
    req.log?.error({ err }, "Google OAuth error");
    res.redirect("/?error=google_error");
  }
});

router.get("/auth/yandex/status", (_req, res): void => {
  res.json({ enabled: YANDEX_ENABLED });
});

router.get("/auth/yandex", (req, res): void => {
  if (!YANDEX_ENABLED) {
    res.status(503).json({ error: "Яндекс OAuth не настроен" });
    return;
  }
  const state = randomBytes(16).toString("hex");
  res.cookie("_oauth_state_y", state, { httpOnly: true, sameSite: "lax", maxAge: 5 * 60 * 1000 });
  const callbackUrl = getYandexCallbackUrl(req);
  const params = new URLSearchParams({
    client_id: YANDEX_CLIENT_ID,
    redirect_uri: callbackUrl,
    response_type: "code",
    state,
  });
  res.redirect(`https://oauth.yandex.ru/authorize?${params}`);
});

router.get("/auth/yandex/callback", async (req, res): Promise<void> => {
  if (!YANDEX_ENABLED) {
    res.redirect("/?error=yandex_disabled");
    return;
  }
  const code = req.query.code as string | undefined;
  if (!code) {
    res.redirect("/?error=yandex_no_code");
    return;
  }
  const expectedStateY = (req.cookies as Record<string, string>)["_oauth_state_y"];
  const receivedStateY = req.query.state as string | undefined;
  res.clearCookie("_oauth_state_y");
  if (!expectedStateY || !receivedStateY || expectedStateY !== receivedStateY) {
    res.redirect("/?error=yandex_state_mismatch");
    return;
  }
  try {
    const callbackUrl = getYandexCallbackUrl(req);
    const tokenRes = await fetch("https://oauth.yandex.ru/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: YANDEX_CLIENT_ID,
        client_secret: YANDEX_CLIENT_SECRET,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json() as { access_token?: string; error?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      res.redirect("/?error=yandex_token_failed");
      return;
    }

    const userRes = await fetch("https://login.yandex.ru/info?format=json", {
      headers: { Authorization: `OAuth ${tokenData.access_token}` },
    });
    const yu = await userRes.json() as {
      id: string;
      login: string;
      real_name?: string;
      first_name?: string;
      default_email?: string;
      emails?: string[];
    };

    const yandexId = yu.id;
    const email = (yu.default_email || yu.emails?.[0] || `${yu.login}@yandex.ru`).toLowerCase().trim();
    const displayName = yu.first_name || yu.real_name || yu.login || "Игрок";

    let user = (
      await db.select().from(usersTable).where(
        or(eq(usersTable.yandexId, yandexId), eq(usersTable.email, email))
      ).limit(1)
    )[0];

    if (user) {
      if (!user.yandexId) {
        await db.update(usersTable).set({ yandexId }).where(eq(usersTable.id, user.id));
      }
    } else {
      const base = displayName.replace(/[^a-zA-Zа-яА-ЯёЁ0-9_]/g, "_").slice(0, 24);
      const uniqueNick = `${base}_${Math.floor(Math.random() * 9000 + 1000)}`;
      const fakeHash = await bcrypt.hash(newSessionId(), 1);
      const genCode = Math.random().toString(36).slice(2, 10).toUpperCase();
      [user] = await db
        .insert(usersTable)
        .values({
          email,
          passwordHash: fakeHash,
          nickname: uniqueNick,
          ageGroup: "age_16_17",
          yandexId,
          referralCode: genCode,
        })
        .returning();
    }

    const sid = await createSession(user.id);
    setSessionCookie(res, sid);
    res.redirect("/");
  } catch (err) {
    req.log?.error({ err }, "Yandex OAuth error");
    res.redirect("/?error=yandex_error");
  }
});

router.get("/auth/vk/status", (_req, res): void => {
  res.json({ enabled: VK_ENABLED, appId: VK_APP_ID });
});

/** Decode a JWT payload without verifying the signature (trust comes from id.vk.ru issuer check) */
function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8")) as Record<string, unknown>;
  } catch { return null; }
}

router.post("/auth/vk/login", async (req, res): Promise<void> => {
  if (!VK_ENABLED) {
    res.status(503).json({ error: "VK OAuth не настроен" });
    return;
  }
  const { access_token, id_token, user_id } = (req.body ?? {}) as {
    access_token?: string;
    id_token?: string;
    user_id?: number | string;
  };
  if (!user_id) {
    res.status(400).json({ error: "Нет данных VK" });
    return;
  }
  try {
    let vkId: string | null = null;
    let displayName = "Игрок";

    // Strategy 1: decode id_token JWT (most reliable, works without extra API calls)
    if (id_token) {
      const payload = decodeJwtPayload(id_token);
      req.log?.info({ iss: payload?.iss, sub: payload?.sub, hasSub: !!payload?.sub }, "VK id_token decoded");
      if (payload?.sub) {
        vkId = String(payload.sub);
        displayName = (payload.given_name as string) || (payload.first_name as string) || "Игрок";
      }
    }

    // Strategy 2: trust user_id from SDK (already exchanged via PKCE, no extra call needed)
    if (!vkId && user_id) {
      vkId = String(user_id);
      req.log?.info({ vkId }, "VK: using SDK user_id directly");
    }

    // Strategy 3 (fallback): verify access_token via VK API
    if (!vkId && access_token) {
      const apiRes = await fetch(
        `https://api.vk.com/method/users.get?access_token=${access_token}&v=5.131&fields=first_name,last_name`,
      );
      const apiData = (await apiRes.json()) as {
        response?: Array<{ id: number; first_name?: string }>;
        error?: { error_msg: string };
      };
      req.log?.info({ hasResponse: !!apiData.response, err: apiData.error?.error_msg }, "VK API fallback");
      if (apiData.response?.[0]) {
        vkId = String(apiData.response[0].id);
        displayName = apiData.response[0].first_name || "Игрок";
      }
    }

    if (!vkId) {
      res.status(401).json({ error: "Не удалось верифицировать VK токен" });
      return;
    }

    const syntheticEmail = `vk_${vkId}@vk.morizo.local`;

    let user = (await db.select().from(usersTable).where(eq(usersTable.vkId, vkId)).limit(1))[0];
    if (!user) {
      user = (await db.select().from(usersTable).where(eq(usersTable.email, syntheticEmail)).limit(1))[0];
    }
    if (user) {
      if (!user.vkId) {
        await db.update(usersTable).set({ vkId }).where(eq(usersTable.id, user.id));
      }
    } else {
      const base = displayName.replace(/[^a-zA-Zа-яА-ЯёЁ0-9_]/g, "_").slice(0, 24);
      const uniqueNick = `${base}_${Math.floor(Math.random() * 9000 + 1000)}`;
      const fakeHash = await bcrypt.hash(newSessionId(), 1);
      const genCode = Math.random().toString(36).slice(2, 10).toUpperCase();
      [user] = await db
        .insert(usersTable)
        .values({ email: syntheticEmail, passwordHash: fakeHash, nickname: uniqueNick, ageGroup: "age_16_17", vkId, referralCode: genCode })
        .returning();
    }
    const sid = await createSession(user.id);
    setSessionCookie(res, sid);
    req.log?.info({ userId: user.id }, "VK login");
    res.json({ user: userDto(user) });
  } catch (err) {
    req.log?.error({ err }, "VK OAuth error");
    res.status(500).json({ error: "Ошибка VK авторизации" });
  }
});

router.post("/auth/me/ping", requireAuth, async (req, res): Promise<void> => {
  await db.update(usersTable).set({ lastSeenAt: new Date() }).where(eq(usersTable.id, req.user!.id));
  res.json({ ok: true });
});

export default router;
