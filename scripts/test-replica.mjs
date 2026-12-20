import test from "node:test";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";

test("replica set transactions roll back and serialize concurrent offer updates", async () => {
  if (!process.env.TEST_REPLICA_URI) throw new Error("Set TEST_REPLICA_URI to an isolated replica set.");
  const url = new URL(process.env.TEST_REPLICA_URI);
  const name = "offera_test_" + crypto.randomUUID().replaceAll("-", "");
  url.pathname = "/" + name;
  process.env.DATABASE_URL = url.toString();
  const client = await MongoClient.connect(url.toString());
  const { db, closeMongoConnection } = await import("../src/db/query.ts");
  const { offers } = await import("../src/db/schema.ts");
  const raw = client.db(name);
  const { eq } = await import("../src/db/query.ts");
  try {
    await raw.collection("offers").insertOne({ id: 1, claimCount: 0 });
    await assert.rejects(db.transaction(async tx => {
      await tx.update(offers).set({ claimCount: 99 }).where(eq(offers.id, 1));
      throw new Error("rollback");
    }), /rollback/);
    assert.equal((await raw.collection("offers").findOne({ id: 1 })).claimCount, 0);
    await Promise.all(Array.from({ length: 8 }, () => db.transaction(async tx => {
      const [offer] = await tx.select().from(offers).where(eq(offers.id, 1)).for("update");
      await tx.update(offers).set({ claimCount: offer.claimCount + 1 }).where(eq(offers.id, 1));
    })));
    assert.equal((await raw.collection("offers").findOne({ id: 1 })).claimCount, 8);
  } finally {
    await raw.dropDatabase();
    await closeMongoConnection();
    await client.close();
  }
});
