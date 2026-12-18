import test from "node:test";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
import { ensureVisitIndexes, recordEstimatedVisit, countEstimatedVisits, visitReport } from "../src/lib/shop-visits.mjs";

test("daily shop counts and duplicate protection", async (t) => {
  const client = new MongoClient(process.env.VISIT_TEST_URI || "mongodb://127.0.0.1:27017");
  const db = client.db("visit_test_" + crypto.randomUUID());
  t.after(async () => {
    try { await db.dropDatabase(); } finally { await client.close(); }
  });
  await ensureVisitIndexes(db);
  const now = new Date("2026-12-17T18:29:00Z");
  const visit = { merchantId: 1, customerId: 2, viewedAt: new Date(now - 300000), lat: 1, lng: 2 };
  const record = (changes = {}, time = now) => recordEstimatedVisit(db, { ...visit, ...changes }, time);
  assert.equal(await record({ viewedAt: now }), false);
  assert.equal(await record({ viewedAt: new Date(now - 86400001) }), false);
  const writes = await Promise.all(Array.from({ length: 20 }, () => record()));
  assert.equal(writes.filter(Boolean).length, 1);
  const row = await db.collection("shop_visits").findOne();
  assert.equal(row.visitDay, "2026-12-17");
  assert.ok(!("lat" in row || "lng" in row));
  assert.ok(await record({ merchantId: 3 }));
  assert.ok(await record({ customerId: 4 }));
  const midnight = new Date("2026-12-17T18:30:00Z");
  assert.ok(await record({}, midnight));
  assert.equal(await countEstimatedVisits(db, 1, now), 2);
  assert.equal(await countEstimatedVisits(db, 3, now), 1);
  assert.equal(await countEstimatedVisits(db, 1, midnight), 1);
  assert.equal(await countEstimatedVisits(db, 1, now, midnight), 3);
  assert.deepEqual(await visitReport(db, 1, midnight), {
    today: 1, month: 3, total: 3, unique: 2,
    days: [{ day: "2026-12-18", visits: 1 }, { day: "2026-12-17", visits: 2 }],
  });
  assert.equal((await visitReport(db, 1, new Date("2026-12-31T18:30:00Z"))).month, 0);
  assert.deepEqual(await visitReport(db, 9, midnight), {
    today: 0, month: 0, total: 0, unique: 0, days: [],
  });
});
