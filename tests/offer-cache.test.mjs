import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

process.env.VERCEL_ENV = "test-" + randomUUID();
const { cachedOffers, invalidateOffers } = await import("../src/lib/offer-cache.mjs");
const params = new URLSearchParams("city=pune&page=1");
const page = { offers: [{ id: 1, expiresAt: new Date(Date.now() + 120000).toISOString() }] };

test("missing Redis or failed Redis reads fall back to the database", async () => {
  delete process.env.REDIS_URL;
  assert.equal(await cachedOffers(params, () => page), page);
  process.env.REDIS_URL = "redis://localhost";
  globalThis.offeraRedis = { get: async () => { throw new Error("offline"); } };
  try {
    assert.equal(await cachedOffers(params, () => page), page);
    await assert.rejects(cachedOffers(params, async () => { throw new Error("database"); }), /database/);
  } finally {
    delete globalThis.offeraRedis;
  }
});

test("Redis shares public pages, isolates private requests and refreshes after edits", {
  skip: !process.env.TEST_REDIS_URL,
}, async () => {
  process.env.REDIS_URL = process.env.TEST_REDIS_URL;
  let reads = 0;
  const load = async () => { reads++; await delay(25); return page; };
  try {
    const results = await Promise.all(Array.from({ length: 100 }, () => cachedOffers(params, load)));
    assert.equal(results.length, 100);
    assert.equal(reads, 1);
    await cachedOffers(new URLSearchParams("city=pune&page=1&lat=1&lng=2"), load);
    assert.equal(reads, 1);
    for (const filter of ["mine=1", "q=tea", "sort=nearest"]) {
      await cachedOffers(new URLSearchParams(filter), load);
      await cachedOffers(new URLSearchParams(filter), load);
    }
    assert.equal(reads, 7);
    await cachedOffers(new URLSearchParams("city=pune&page=2"), load);
    assert.equal(reads, 8);
    await invalidateOffers();
    await cachedOffers(params, load);
    assert.equal(reads, 9);
  } finally {
    const client = globalThis.offeraRedis;
    if (client) {
      await client.del("offera:" + process.env.VERCEL_ENV + ":offers:v1:revision");
      client.disconnect();
    }
  }
});
