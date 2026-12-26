import test from "node:test";
import assert from "node:assert/strict";
import { createCsrfToken, verifyCsrfToken, csrfBinding } from "../src/lib/csrf.mjs";
import { clientAddress, roleAllowed, ownedClaimFilter, processClaim } from "../src/lib/security-policy.mjs";
import { totpAt, matchingStep, adminTotpStep } from "../src/lib/totp.mjs";

process.env.JWT_SECRET = "test-only-secret-at-least-32-bytes-long";

test("CSRF signatures bind to the current session and reject tampering", async () => {
  const token = await createCsrfToken("|session-a|");
  assert.equal(await verifyCsrfToken(token, "|session-a|"), true);
  assert.equal(await verifyCsrfToken(token, "|session-b|"), false);
  assert.equal(await verifyCsrfToken(token, ""), false);
  assert.equal(await verifyCsrfToken(token.slice(0, -1) + (token.endsWith("0") ? "1" : "0"), "|session-a|"), false);
  assert.equal(await verifyCsrfToken("invalid"), false);
  assert.equal(csrfBinding(new Map()), "||");
});
test("forwarded addresses are ignored unless proxy hops are explicitly configured", () => {
  const headers = new Headers({ "x-forwarded-for": "192.0.2.1, 192.0.2.2" });
  assert.equal(clientAddress(headers), "unidentified");
  assert.equal(clientAddress(headers, 1), "192.0.2.2");
  assert.equal(clientAddress(headers, 2), "192.0.2.1");
  assert.equal(clientAddress(new Headers({ "x-forwarded-for": "spoofed" }), 1), "unidentified");
});
test("roles and claim ownership restrict access", () => {
  assert.equal(roleAllowed(null, ["ADMIN"]), false);
  assert.equal(roleAllowed({ role: "MERCHANT" }, ["ADMIN"]), false);
  assert.equal(roleAllowed({ role: "ADMIN" }, ["ADMIN"]), true);
  assert.deepEqual(ownedClaimFilter(1, 2), { id: 1, merchantId: 2, status: "PENDING" });
});
test("claim processing sends a single conditional atomic update", async () => {
  const calls = [];
  const collection = { async findOneAndUpdate(...args) { calls.push(args); return { id: 1 }; } };
  await processClaim(collection, 1, 2, { status: "REDEEMED" });
  assert.deepEqual(calls[0][0], { id: 1, merchantId: 2, status: "PENDING" });
  assert.deepEqual(calls[0][1], { $set: { status: "REDEEMED" } });
});
test("TOTP matches RFC 6238 SHA-1 vector and rejects invalid codes", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totpAt(secret, 1), "287082");
  assert.equal(matchingStep(secret, "287082", 59000), 1);
  assert.equal(matchingStep(secret, "invalid", 59000), null);
});

test("local admin clock drift is tolerated without widening production verification", () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const now = 3000000;
  const ahead = totpAt(secret, 102);
  const behind = totpAt(secret, 97);
  assert.equal(adminTotpStep(secret, ahead, now, "development"), 102);
  assert.equal(adminTotpStep(secret, behind, now, "development"), 97);
  assert.equal(adminTotpStep(secret, ahead, now, "production"), null);
  assert.equal(adminTotpStep(secret, behind, now, "production"), null);
  assert.equal(adminTotpStep(secret, totpAt(secret, 104), now, "development"), null);
  assert.equal(adminTotpStep(secret, totpAt(secret, 101), now, "production"), 101);
});
