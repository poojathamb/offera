import test from "node:test";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";

test("password recovery uses single-use codes and revokes sessions", { skip: !process.env.TEST_MONGODB_URI }, async t => {
  const { registerHooks } = await import("node:module");
  const client = new MongoClient(process.env.TEST_MONGODB_URI);
  const db = client.db("offera_test_" + crypto.randomUUID());
  t.after(async () => {
    try { await db.dropDatabase(); } finally { await client.close(); }
  });

  // Run the actual recovery and OTP modules without Next's request context or outbound mail.
  const fixture = globalThis.recoveryFixture = { db, bcrypt };
  process.env.MAIL_USER = process.env.MAIL_APP_PASSWORD = "mock";
  const modules = {
    "next/server": "export const after = fn => recoveryFixture.sent = fn()",
    "@/db/query": "export const getMongoDb = async () => recoveryFixture.db",
    "@/lib/auth": "export const hashPassword = pw => recoveryFixture.bcrypt.hashSync(pw, 10)",
    "@/lib/mail": "export function sendOtpEmail(email, code, reset) { recoveryFixture.message = { email, code, reset }; }",
    "@/lib/http": "export class ApiError extends Error {} export const ok = x => x, rateLimit = async () => {}"
  };
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (Object.hasOwn(modules, id)) return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(modules[id]) };
      return next(id === "@/lib/otp" ? "./otp.js" : id, context);
    }
  });
  t.after(() => { hooks.deregister(); delete globalThis.recoveryFixture; });
  const { recoverPassword } = await import("../src/lib/password-recovery.js");
  for (const role of ["ADMIN", "CUSTOMER", "MERCHANT"]) {
    const email = role.toLowerCase() + "@test.invalid";
    const identifier = role === "ADMIN" ? "admin" : email;
    const accounts = db.collection(role === "CUSTOMER" ? "customers" : "users");
    await accounts.insertOne({ email, username: "admin", role, active: true, sessionVersion: 2 });
    async function request() {
      fixture.message = null;
      await recoverPassword("forgot-password", { role, identifier });
      await fixture.sent;
      assert.equal(fixture.message.email, email);
      assert.equal(fixture.message.reset, true);
      return fixture.message.code;
    }
    const reset = code => recoverPassword("reset-password", { role, identifier, code, newPassword: "a-test-password" });
    const first = await request();
    await assert.rejects(reset("000000"), /Incorrect or expired/);
    await db.collection("otp_challenges").updateMany({}, { $set: { expiresAt: new Date(0) } });
    await assert.rejects(reset(first), /Incorrect or expired/);
    const code = await request();
    await reset(code);
    await assert.rejects(reset(code), /Incorrect or expired/);
    const row = await accounts.findOne({ role });
    assert.equal(row.sessionVersion, 3);
    assert(bcrypt.compareSync("a-test-password", row.passwordHash));
  }
});
