import { randomUUID } from "node:crypto";
import Redis from "ioredis";

const prefix = `offera:${process.env.VERCEL_ENV || process.env.NODE_ENV || "local"}:offers:v1`;
const revision = prefix + ":revision";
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
  const ttl = Math.min(60, Math.floor((expiry - Date.now()) / 1000));
  if (ttl > 0) await client.set(key, JSON.stringify(page), "EX", ttl).catch(() => {});
  return page;
}
