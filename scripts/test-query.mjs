// Run with TEST_MONGODB_URI set and node --experimental-transform-types --test scripts/test-query.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { offers, merchants } from "../src/db/schema.ts";

test("MongoDB filters preserve join, fallback and mutation semantics", { skip: !process.env.TEST_MONGODB_URI }, async () => {
  const uri = new URL(process.env.TEST_MONGODB_URI);
  const name = "offera_query_test_" + randomUUID();
  uri.pathname = "/" + name;
  process.env.DATABASE_URL = uri.href;
  const { db, getMongoDb, closeMongoConnection, eq, and, or, ilike } = await import("../src/db/query.ts");
  const mongo = await getMongoDb();
  assert.equal(mongo.databaseName, name);
  try {
    await mongo.collection("offers").insertMany([
      { id: 1, merchantId: 4, status: "APPROVED", title: "Tea" },
      { id: 2, merchantId: 5, status: "APPROVED", title: "Cake" },
      { id: 3, merchantId: 4, status: "PENDING", title: "Coffee" },
    ]);
    await mongo.collection("merchants").insertOne({ id: 4, businessName: "Cafe" });
    const query = () => db.select({ id: offers.id, store: merchants.businessName }).from(offers)
      .leftJoin(merchants, eq(merchants.id, offers.merchantId));
    const result = await query().where(and(eq(offers.status, "APPROVED"),
      or(eq(merchants.businessName, "Cafe"), ilike(offers.title, "%cake%"))));
    assert.deepEqual(result.sort((a, b) => a.id - b.id), [{ id: 1, store: "Cafe" }, { id: 2, store: undefined }]);
    assert.equal((await query().where(or(eq(offers.id, 1), eq(offers.id, 3)))).length, 2);
    assert.equal((await query().where(eq(offers.id, { $ne: 1 }))).length, 0);
    await db.update(offers).set({ title: "New" }).where(and(eq(offers.merchantId, 4), eq(offers.status, "PENDING")));
    assert.deepEqual(await mongo.collection("offers").distinct("id", { title: "New" }), [3]);
    await db.delete(offers).where(eq(offers.id, 2));
    assert.equal(await mongo.collection("offers").countDocuments(), 2);
  } finally {
    await mongo.dropDatabase();
    await closeMongoConnection();
  }
});

test("shared Mongo pool and concurrent, independent request limits", { skip: !process.env.TEST_MONGODB_URI }, async () => {
  const { retryAfterSeconds } = await import("../src/lib/rate-limit.mjs");
  const uri = new URL(process.env.TEST_MONGODB_URI);
  const name = "offera_pool_test_" + randomUUID();
  uri.pathname = "/" + name;
  process.env.DATABASE_URL = uri.href;
  const first = await import("../src/db/query.ts?first");
  const second = await import("../src/db/query.ts?second");
  const handles = await Promise.all(Array.from({ length: 100 }, (_, i) =>
    (i % 2 ? first : second).getMongoDb()));
  const mongo = handles[0];
  assert.equal(mongo.databaseName, name);
  try {
    assert.equal(new Set(handles).size, 1);
    const buckets = await mongo.createCollection("security_rate_limits");
    const now = Date.now();
    const results = await Promise.all(Array.from({ length: 100 }, (_, i) =>
      retryAfterSeconds(buckets, "login:" + i % 4, 10, 60000, now)));
    for (let id = 0; id < 4; id++) {
      const retries = results.filter((_, index) => index % 4 === id);
      assert.equal(retries.filter(v => v === 0).length, 10);
      assert.equal(retries.filter(v => v === 60).length, 15);
    }
    assert.equal(await retryAfterSeconds(buckets, "login:0", 10, 60000, now + 59000), 1);
    assert.equal(await retryAfterSeconds(buckets, "login:0", 10, 60000, now + 60000), 0);
  } finally {
    await mongo.dropDatabase();
    await first.closeMongoConnection();
  }
});

test("public offer pages filter before counting and keep equal scores stable", { skip: !process.env.TEST_MONGODB_URI }, async () => {
  const { MongoClient } = await import("mongodb");
  const { offerPage } = await import("../src/lib/offer-page.mjs");
  const client = new MongoClient(process.env.TEST_MONGODB_URI);
  const db = client.db("offera_page_test_" + randomUUID());
  try {
    await db.collection("cities").insertOne({ id: 1, slug: "pune" });
    await db.collection("categories").insertOne({ id: 1, slug: "restaurants" });
    await db.collection("merchants").insertMany([{ id: 1, status: "APPROVED" }, { id: 2, status: "PENDING" }]);
    const active = { status: "APPROVED", cityId: 1, categoryId: 1, merchantId: 1, claimCount: 5,
      startsAt: new Date(0), expiresAt: new Date(Date.now() + 86400000), title: "Tea (hot)" };
    await db.collection("offers").insertMany([
      ...Array.from({ length: 11 }, (_, id) => ({ ...active, id })),
      { ...active, id: 11, merchantId: 2 }, { ...active, id: 12, expiresAt: new Date(0) },
    ]);
    const load = page => offerPage(db, new URLSearchParams({ page, city: "pune", sort: "popular", q: "(hot)", limit: 9 }), { id: 1 });
    const first = await load(1), last = await load(2);
    assert.equal(first.total, 11);
    assert.equal(first.pages, 2);
    assert.equal(first.rows.length, 9);
    assert.equal(last.rows.length, 2);
    assert.equal(new Set([...first.rows, ...last.rows].map(r => r.id)).size, 11);
    assert.deepEqual((await load(3)).rows, []);
  } finally {
    await db.dropDatabase();
    await client.close();
  }
});
