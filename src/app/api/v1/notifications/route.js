import { adminAllowed } from "@/lib/operations.mjs";
import { storeFeed } from "@/lib/store-alerts.mjs";
import { db, getMongoDb } from "@/db";
import { notifications, merchants, pushTokens } from "@/db/schema";
import { and, eq, desc, inArray, isNull, or } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, str, audit, notify, rateLimit } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const session = await getSession(req);
  const sp = req.nextUrl.searchParams;
  let cond;
  if (session?.role === "MERCHANT") {
    const m = await getMerchantFor(session);
    if (!m) return ok({ notifications: [], unread: 0 });
    cond = and(eq(notifications.audience, "MERCHANT"), eq(notifications.merchantId, m.id));
  } else if (session && session.role === "ADMIN" && adminAllowed(session.adminRole, "notifications")) {
    cond = eq(notifications.audience, "ADMINS");
  } else {
    const cityId = Number(sp.get("cityId")) || 0;
    cond = and(eq(notifications.audience, "CUSTOMERS"), cityId ? or(eq(notifications.cityId, cityId), isNull(notifications.cityId)) : isNull(notifications.cityId));
  }
  const [general, stores] = await Promise.all([
    db.select().from(notifications).where(cond).orderBy(desc(notifications.createdAt)).limit(30),
    session?.role === "CUSTOMER" ? storeFeed(await getMongoDb(), session.uid) : [],
  ]);
  const rows = [...general, ...stores].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  return Response.json({ notifications: rows, unread: rows.filter(r => !r.read).length },
    { headers: { "Cache-Control": "private, no-store" } });
});

export const PATCH = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["MERCHANT", "ADMIN"]);
  const b = await readBody(req);
  let cond;
  if (session.role === "MERCHANT") {
    const m = await getMerchantFor(session);
    cond = and(eq(notifications.audience, "MERCHANT"), eq(notifications.merchantId, m.id));
  } else {
    cond = eq(notifications.audience, "ADMINS");
  }
  if (Array.isArray(b.ids) && b.ids.length) cond = and(cond, inArray(notifications.id, b.ids.map(Number)));
  await db.update(notifications).set({ read: true }).where(cond);
  return ok({ ok: true });
});

export const POST = handle(async (req) => {
  const b = await readBody(req);
  // Push token registration (requires explicit user consent on the client).
  if (b.token) {
    const session = requireAuth(await getSession(req), ["CUSTOMER", "MERCHANT", "ADMIN"]);
    await rateLimit(`push:${session.role}:${session.uid}`, 10, 60000);
    await db.insert(pushTokens).values({
      token: String(b.token).slice(0, 500), role: session.role,
      cityId: b.cityId ? Number(b.cityId) : null, merchantId: session.role === "MERCHANT" ? (await getMerchantFor(session))?.id : null,
    });
    return ok({ ok: true });
  }
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const audience = ["CUSTOMERS", "MERCHANTS", "ADMINS"].includes(b.audience) ? b.audience : "CUSTOMERS";
  const title = str(b.title, { min: 4, max: 90, label: "Title" });
  const body = str(b.body, { min: 4, max: 300, label: "Message" });
  if (audience === "MERCHANTS") {
    const ms = await db.select({ id: merchants.id }).from(merchants).where(eq(merchants.status, "APPROVED"));
    await notify(ms.map((m) => ({ audience: "MERCHANT", merchantId: m.id, title, body, type: "SYSTEM" })));
  } else if (audience === "CUSTOMERS") {
    await notify({ audience: "CUSTOMERS", cityId: b.cityId ? Number(b.cityId) : null, title, body, type: "OFFER" });
  } else {
    await notify({ audience: "ADMINS", title, body, type: "SYSTEM" });
  }
  await audit(session, "BROADCAST_NOTIFICATION", "notification", audience, { title });
  return ok({ ok: true }, 201);
});