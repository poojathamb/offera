<<<<<<< HEAD
import { adminAllowed, adminResource } from "@/lib/operations.mjs";
import { clientAddress, roleAllowed } from "@/lib/security-policy.mjs";
=======
import { invalidateOffers } from "@/lib/offer-cache.mjs";
import { retryAfterSeconds } from "@/lib/rate-limit.mjs";
import { requestAddress, roleAllowed } from "@/lib/security-policy.mjs";
>>>>>>> origin/main
import { verifyCsrfToken, csrfBinding } from "@/lib/csrf.mjs";
import { db } from "@/db";
import { getMongoDb } from "@/db/query";
import { auditLogs, notifications, settings } from "@/db/schema";
import { eq } from "@/db/query";

export class ApiError extends Error {
  constructor(message, status = 400, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const ok = (data = {}, status = 200) => Response.json(data, { status });
export const fail = (message, status = 400, extra = {}) => Response.json({ error: message, ...extra }, { status });

// Only anonymous reference data is memoized. Never store responses or cookies.
const references = globalThis.offeraReferences ??= new Map();
export async function referenceRows(key, load) {
  const hit = references.get(key);
  if (hit && hit.expires > Date.now()) return hit.rows;
  const entry = { expires: Date.now() + 10000, rows: Promise.resolve(load()) };
  if (references.size >= 64) references.delete(references.keys().next().value);
  references.set(key, entry);
  try { return await entry.rows; } catch (error) {
    if (references.get(key) === entry) references.delete(key);
    throw error;
  }
}

export function handle(fn) {
  return async (req, ctx) => {
    const started = performance.now();
    let status = 500;
    try {
      await requireCsrf(req);
<<<<<<< HEAD
      const params = req.nextUrl.searchParams;
      const q = params.get("q") || "";
      if (q.length > 100 || Array.from(q).some(c => c.charCodeAt(0) < 32)) throw new ApiError("Invalid search text.");
      for (const key of ["page", "limit"]) {
        if (params.has(key) && !/^[1-9]\d{0,5}$/.test(params.get(key))) throw new ApiError("Invalid pagination.");
      }
      if (params.get("lat") || params.get("lng")) {
        for (const [key, bound] of [["lat", 90], ["lng", 180]]) {
          const raw = params.get(key)?.trim();
          if (!raw || !Number.isFinite(Number(raw)) || Math.abs(Number(raw)) > bound) throw new ApiError("Invalid coordinates.");
        }
      }
      const result = await fn(req, ctx);
      if (req.method !== "GET" && /^\/api\/v1\/(cities|areas|categories)(\/|$)/.test(req.nextUrl.pathname)) references.clear();
      status = result.status;
      return result;
    } catch (e) {
      status = e instanceof ApiError ? e.status : 500;
      if (e instanceof ApiError) return fail(e.message, e.status, e.extra);

=======
      const response = await fn(req, ctx);
      if (response.ok && !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
          /^\/api\/v1\/(admin\/(offers|merchants)|offers|merchants|areas|categories|cities|subscriptions|claims)(\/|$)/.test(req.nextUrl.pathname)) {
        await invalidateOffers();
      }
      return response;
    } catch (e) {
      if (e instanceof ApiError) {
        const response = fail(e.message, e.status, e.extra);
        if (e.status === 429 && e.extra?.retryAfter) response.headers.set("Retry-After", String(e.extra.retryAfter));
        return response;
      }
      if (e?.name === "MongoWaitQueueTimeoutError" || e?.name === "MongoServerSelectionError") {
        return fail("Database temporarily unavailable. Please try again shortly.", 503);
      }
      console.error("[api]", e);
>>>>>>> origin/main
      return fail("Something went wrong. Please try again.", 500);
    } finally {
      const durationMs = Math.round(performance.now() - started);
      if (status >= 500 || durationMs >= 1000) {
        const resource = req.nextUrl.pathname.split("/")[3];
        console.warn(JSON.stringify({ event: "api_health", resource, method: req.method, status, durationMs }));
      }
    }
  };
}

export async function readBody(req) {
  try {
    return await req.json();
  } catch {
    throw new ApiError("Invalid request body");
  }
}

export function clientIp(req) {
  return requestAddress(req.headers);
}

export async function rateLimit(key, limit, windowMs) {
  const collection = (await getMongoDb()).collection("security_rate_limits");
  const retryAfter = await retryAfterSeconds(collection, key, limit, windowMs);
  if (retryAfter) {
    throw new ApiError(`Too many requests. Please try again in ${retryAfter} seconds.`, 429, { retryAfter });
  }
}

export function requireAuth(session, roles) {
  if (!session) throw new ApiError("Please sign in to continue.", 401);
  if (!roleAllowed(session, roles)) throw new ApiError("You do not have access to this resource.", 403);
  const resource = session.role === "ADMIN" && adminResource(session.requestPath || "", session.requestMethod);
  if (resource && !adminAllowed(session.adminRole, resource)) throw new ApiError("You do not have access to this resource.", 403);
  return session;
}

export async function requireCsrf(req) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  const trusted = (process.env.TRUSTED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (origin) {
    let parsed;
    try { parsed = new URL(origin); } catch { throw new ApiError("Invalid origin.", 403); }
    if (parsed.origin !== origin || (origin !== new URL(req.url).origin && !trusted.includes(origin))) throw new ApiError("Cross-site request blocked.", 403);
  } else if (req.headers.get("sec-fetch-site") === "cross-site") throw new ApiError("Cross-site request blocked.", 403);
  const cookie = req.cookies?.get("dl_csrf")?.value;
  const header = req.headers.get("x-csrf-token");
  if (cookie && header && cookie === header && await verifyCsrfToken(header, csrfBinding(req.cookies))) return;
  throw new ApiError("Security token missing or expired. Refresh and try again.", 403);
}

export async function audit(session, action, entityType = "", entityId = "", meta = null) {
  try {
    await db.insert(auditLogs).values({
      adminId: session?.uid ?? null,
      adminName: session?.name || "System",
      action,
      entityType,
      entityId: String(entityId),
      meta,
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}

export async function notify(rows) {
  try {
    const list = Array.isArray(rows) ? rows : [rows];
    await db.insert(notifications).values(list);
    // FCM push dispatch hook — enabled when FCM_SERVER_KEY is configured.
    const { dispatchPush } = await import("./push");
    dispatchPush(list).catch(() => {});
  } catch (e) {
    console.error("notify failed", e);
  }
}

export async function getSetting(key, fallback) {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return fallback;
  }
}

export async function setSetting(key, value) {
  const v = JSON.stringify(value);
  await (await getMongoDb()).collection(settings.collectionName).updateOne(
    { key }, { $set: { value: v, updatedAt: new Date() } }, { upsert: true }
  );
}

export function str(v, { min = 0, max = 500, label = "Field" } = {}) {
  const s = String(v ?? "").trim();
  if (s.length < min) throw new ApiError(`${label} is required.`);
  if (s.length > max) throw new ApiError(`${label} is too long.`);
  return s.replace(/</g, "‹").replace(/>/g, "›"); // basic XSS hardening for stored text
}

export function num(v, { min = 0, max = 1e9, label = "Value", def = 0 } = {}) {
  const n = Number(v);
  if (v === "" || v == null || isNaN(n)) return def;
  if (n < min || n > max) throw new ApiError(`${label} must be between ${min} and ${max}.`);
  return Math.round(n);
}
