import { createHash, randomUUID } from "node:crypto";
import Redis from "ioredis";

// Keep separate databases from sharing public cache entries on the same Redis instance.
const database = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const namespace = createHash("sha256").update(database).digest("hex").slice(0, 20);
const prefix = `offera:${process.env.VERCEL_ENV || process.env.NODE_ENV || "local"}:${namespace}:offers:v2`;
export const offerCacheRevisionKey = prefix + ":revision";
const revision = offerCacheRevisionKey;
const pending = new Map();

function redis() {
  if (!process.env.REDIS_URL) return null;
  if (!globalThis.offeraRedis) {
    const client = new Redis(process.env.REDIS_URL, {
      connectTimeout: 1000, commandTimeout: 750, maxRetriesPerRequest: 0,
      retryStrategy: attempt => Math.min(attempt * 1000, 30000),
    });
    client.on("error", () => console.warn("Redis unavailable, using MongoDB for offers."));
    globalThis.offeraRedis = client;
  }
  return globalThis.offeraRedis;
}

export async function invalidateOffers() {
  // A late read can only populate its old revision. Old pages expire on their own.
  try {
    await redis()?.set(revision, randomUUID());
  } catch {
    console.warn("Offer cache invalidation unavailable. Cached pages expire within 60 seconds.");
  }
}

export async function cachedOffers(params, load) {
  if (params.has("mine") || params.get("q") || params.get("sort") === "nearest") return load();
  const fields = ["city", "category", "dtype", "expiring", "featured", "sort", "page", "limit"];
  const query = JSON.stringify(fields.map(field => params.get(field)));
  let client, key;
  try {
    client = redis();
    if (!client || client.status === "reconnecting") return load();
    const version = await client.get(revision);
    key = `${prefix}:${version || "initial"}:${query}`;
  } catch {
    return load();
  }
  if (!pending.has(key)) {
    pending.set(key, readPage(client, key, load, params.get("featured") === "1").finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

async function readPage(client, key, load, featured) {
  try {
    const cached = await client.get(key);
    if (cached) return JSON.parse(cached);
  } catch {
    return load();
  }
  const page = await load();
  if (!page.offers.length) return page;
  const expiry = Math.min(...page.offers.map(o => Math.min(
    Date.parse(o.expiresAt), featured && o.featuredUntil ? Date.parse(o.featuredUntil) : Infinity
  )));
  const now = Date.now();
  // Weekly schedules change on minute boundaries in India.
  const scheduled = page.offers.some(o => o.weekdays?.length || o.dailyStartMinute != null);
  const scheduleTtl = scheduled ? Math.floor((60000 - now % 60000) / 1000) : 60;
  const ttl = Math.min(60, scheduleTtl, Math.floor((expiry - now) / 1000));
  if (ttl > 0) await client.set(key, JSON.stringify(page), "EX", ttl).catch(() => {});
  return page;
}
