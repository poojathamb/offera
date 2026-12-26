import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { totpAt } from "../src/lib/totp.mjs";

test("admin enrollment verifies the QR secret and rejects a different challenge", {
  skip: !process.env.TEST_MONGODB_URI,
}, async () => {
  const client = await MongoClient.connect(process.env.TEST_MONGODB_URI);
  const db = client.db("offera_test_" + randomUUID().replaceAll("-", ""));
  const previousKey = process.env.MFA_ENCRYPTION_KEY;
  process.env.MFA_ENCRYPTION_KEY = randomUUID() + randomUUID();
  globalThis.offeraMfaTestDb = db;
  const stub = source => ({ shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(source) });
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (id === "@/db/query") return stub("export async function getMongoDb() { return globalThis.offeraMfaTestDb; }");
      if (id === "@/lib/http") return stub("export class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }");
      if (id.startsWith("@/lib/")) {
        return next(new URL("../src/" + id.slice(2) + (id.endsWith(".mjs") ? "" : ".js"), import.meta.url).href, context);
      }
      return next(id, context);
    },
  });
  try {
    const { createAdminChallenge, adminSetup, completeAdminMfa } = await import("../src/lib/admin-mfa.js");
    const user = { id: 1, role: "ADMIN", active: true, email: "test@example.invalid", sessionVersion: 1 };
    await db.collection("users").insertOne(user);
    const request = token => ({ cookies: { get: () => ({ value: token }) } });
    const first = request(await createAdminChallenge(user));
    const second = request(await createAdminChallenge(user));
    const a = await adminSetup(first);
    const b = await adminSetup(second);
    assert.ok(a.qrDataUrl.startsWith("data:image/png;base64,"));
    assert.equal(new URL(a.uri).searchParams.get("secret"), a.secret);
    assert.notEqual(a.secret, b.secret);
    const step = Math.floor(Date.now() / 30000);
    const wrong = totpAt(a.secret, step);
    // Avoid an accidental six-digit collision within the accepted window.
    if (![step - 1, step, step + 1].some(n => totpAt(b.secret, n) === wrong)) {
      await assert.rejects(completeAdminMfa(second, wrong), /Incorrect authenticator code/);
    }
    const { recoveryCodes } = await completeAdminMfa(second, totpAt(b.secret, step));
    assert.equal(recoveryCodes.length, 10);
    await assert.rejects(completeAdminMfa(second, totpAt(b.secret, step)), /expired/);
    const enrolled = await db.collection("users").findOne({ id: 1 });
    const nextLogin = request(await createAdminChallenge(enrolled));
    assert.equal((await adminSetup(nextLogin)).enrollment, false);
    await assert.rejects(completeAdminMfa(nextLogin, totpAt(b.secret, step)), /already used/);
  } finally {
    hooks.deregister();
    delete globalThis.offeraMfaTestDb;
    if (previousKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = previousKey;
    try { await db.dropDatabase(); } finally { await client.close(); }
  }
});
