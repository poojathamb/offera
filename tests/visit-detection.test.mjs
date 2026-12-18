import test from "node:test";
import assert from "node:assert/strict";
import { nearbyShop, advanceVisit } from "../src/lib/visit-detection.mjs";
import { visitProof, readVisitProof } from "../src/lib/visit-proof.js";

const now = Date.now();
const shop = { lat: 16.7, lng: 74.24 };
const reading = { ...shop, accuracy: 10, timestamp: now };

test("accept only one close match with a fresh, accurate reading", () => {
  assert.equal(nearbyShop([shop], reading, now), shop);
  assert.equal(nearbyShop([shop, { ...shop }], reading, now), null);
  for (const change of [{ lat: 16.701 }, { accuracy: 31 }, { timestamp: now - 31000 }, { lng: null }]) {
    assert.equal(nearbyShop([shop], { ...reading, ...change }, now), null);
  }
});

test("passing by, five minutes of readings, and a stale gap", () => {
  let progress = {};
  for (let seconds = 0; seconds <= 300; seconds += 20) {
    progress = advanceVisit(progress, now + seconds * 1000);
    assert.equal(progress.complete, seconds === 300);
  }
  assert.equal(advanceVisit(progress, now + 361000).complete, false);
  assert.equal(advanceVisit({}, now + 300000).complete, false);
});

test("signed view and dwell time belong to one customer and shop", async () => {
  process.env.JWT_SECRET = crypto.randomUUID();
  const user = { uid: 3, role: "CUSTOMER" };
  assert.equal(await visitProof(null, 8), null);
  const view = await visitProof(user, 8);
  const proof = await readVisitProof(view.token, 3);
  assert.equal(proof.merchantId, 8);
  assert.equal(await readVisitProof(view.token, 4), null);
  assert.equal(await readVisitProof(view.token + "x", 3), null);
  const expired = await visitProof(user, 8, { viewedAt: now - 86400001 });
  assert.equal(await readVisitProof(expired.token, 3), null);
  const next = await visitProof(user, 8, { ...proof, ...advanceVisit(proof, now) });
  assert.equal((await readVisitProof(next.token, 3)).since, now);
});
