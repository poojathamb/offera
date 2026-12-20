import test from "node:test";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
import { processClaim } from "../src/lib/security-policy.mjs";

test("MongoDB concurrent redemption allows only one winner", { skip: !process.env.TEST_MONGODB_URI }, async () => {
  const client = new MongoClient(process.env.TEST_MONGODB_URI);
  await client.connect();
  const db = client.db("offera_test_" + crypto.randomUUID().replaceAll("-", ""));
  try {
    const claims = db.collection("claims");
    await claims.insertOne({ id: 1, merchantId: 2, status: "PENDING" });
    const results = await Promise.all(Array.from({ length: 20 }, () => processClaim(claims, 1, 2, { status: "REDEEMED" })));
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(await processClaim(claims, 1, 3, { status: "REJECTED" }), null);
  } finally {
    await db.dropDatabase();
    await client.close();
  }
});
