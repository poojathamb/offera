import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createHash } from "node:crypto";

test("local auth limits isolate accounts and issued challenges without trusting headers", async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  const calls = [];
  const token = "a".repeat(64);
  const hash = createHash("sha256").update(token).digest("hex");
  globalThis.offeraLimitTest = { calls, hash };
  const stub = source => ({ shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(source) });
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (id === "@/lib/http") return stub(
        "export const clientIp = () => 'unidentified'; export async function rateLimit(...args) { globalThis.offeraLimitTest.calls.push(args); }"
      );
      if (id === "@/db/query") return stub(
        "export async function getMongoDb() { return { collection: () => ({ findOne: async q => q._id === globalThis.offeraLimitTest.hash ? { _id: q._id } : null }) }; }"
      );
      return next(id, context);
    },
  });
  try {
    const { beginAuthRateLimit, limitLocalAuth } = await import("../src/lib/auth-rate-limit.js");
    const req = value => ({ cookies: { get: () => ({ value }) } });
    assert.equal(await beginAuthRateLimit(req(), "admin-login"), true);
    await limitLocalAuth(req(), "admin-login", { username: " A@example.com " });
    await limitLocalAuth(req(), "admin-login", { username: "b@example.com" });
    assert.notEqual(calls[1][0], calls[2][0]);
    await limitLocalAuth(req(token), "admin-mfa-verify", {});
    await limitLocalAuth(req("b".repeat(64)), "admin-mfa-verify", {});
    assert.match(calls[3][0], /challenge:/);
    assert.match(calls[4][0], /invalid$/);
    process.env.NODE_ENV = "production";
    assert.equal(await beginAuthRateLimit(req(), "admin-login"), false);
    assert.equal(calls.at(-1)[0], "admin-login:unidentified");
  } finally {
    hooks.deregister();
    delete globalThis.offeraLimitTest;
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
