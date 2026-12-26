import test from "node:test";
import assert from "node:assert/strict";
import { requestAddress } from "../src/lib/security-policy.mjs";

test("trust client IPs only at a configured proxy or Vercel edge", () => {
  const headers = new Headers({
    "x-vercel-forwarded-for": "203.0.113.7",
    "x-forwarded-for": "192.0.2.1, 192.0.2.2",
  });
  assert.equal(requestAddress(headers, {}), "unidentified");
  assert.equal(requestAddress(headers, { VERCEL: "1", VERCEL_ENV: "development" }), "unidentified");
  assert.equal(requestAddress(headers, { TRUSTED_PROXY_HOPS: "1" }), "192.0.2.2");
  const env = { VERCEL: "1", VERCEL_ENV: "production" };
  assert.equal(requestAddress(headers, env), "203.0.113.7");
  headers.set("x-vercel-forwarded-for", "2001:db8::1");
  assert.equal(requestAddress(headers, env), "2001:db8::1");
  headers.delete("x-vercel-forwarded-for");
  assert.equal(requestAddress(headers, env), "192.0.2.2");
  assert.equal(requestAddress(new Headers(), env), "unidentified");
});
