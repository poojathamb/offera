import crypto from "node:crypto";
import { getMongoDb } from "@/db/query";
import { ApiError } from "@/lib/http";

import { newTotpSecret, adminTotpStep } from "@/lib/totp.mjs";
import { adminAuthenticatorUri, adminEnrollmentQr } from "@/lib/admin-qr.mjs";
function encryptionKey() {
  const secret = process.env.MFA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("MFA encryption key must be at least 32 bytes.");
  return crypto.hkdfSync("sha256", secret, "", "offera-mfa-encryption-v1", 32);
}
function encrypt(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(b => b.toString("base64")).join(".");
}
function decrypt(text) {
  const [iv, tag, data] = text.split(".").map(s => Buffer.from(s, "base64"));
  const cipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString("utf8");
}
const hash = text => crypto.createHash("sha256").update(text).digest("hex");
const collection = async name => (await getMongoDb()).collection(name);
export const challengeCookie = "offera_admin_challenge";
export const challengeOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 300 });
export async function createAdminChallenge(user) {
  const token = crypto.randomBytes(32).toString("hex");
  const secret = user.mfaSecret ? null : newTotpSecret();
  await (await collection("admin_mfa_challenges")).insertOne({
    _id: hash(token), userId: user.id, version: Number(user.sessionVersion || 0),
    setupSecret: secret ? encrypt(secret) : null, expiresAt: new Date(Date.now() + 300000), attempts: 0,
  });
  return token;
}
export async function readAdminChallenge(req) {
  const token = req.cookies?.get(challengeCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new ApiError("Restart admin sign in.", 401);
  const challenges = await collection("admin_mfa_challenges");
  const challenge = await challenges.findOneAndUpdate(
    { _id: hash(token), expiresAt: { $gt: new Date() }, attempts: { $lt: 8 } },
    { $inc: { attempts: 1 } }, { returnDocument: "after" }
  );
  if (!challenge) throw new ApiError("Admin verification expired. Restart sign in.", 401);
  const user = await (await collection("users")).findOne({ id: challenge.userId, role: "ADMIN", active: true });
  if (!user || user.status === "SUSPENDED" || Number(user.sessionVersion || 0) !== challenge.version ||
      (user.lockedUntil && new Date(user.lockedUntil) > new Date())) throw new ApiError("Admin verification expired.", 401);
  return { challenge, user, challenges };
}
export async function adminSetup(req) {
  const { challenge, user } = await readAdminChallenge(req);
  if (user.mfaSecret || !challenge.setupSecret) return { enrollment: false };
  const secret = decrypt(challenge.setupSecret);
  const uri = adminAuthenticatorUri(user.email, secret);
  return { enrollment: true, secret, uri, qrDataUrl: await adminEnrollmentQr(uri) };
}
export async function completeAdminMfa(req, code) {
  const { challenge, user, challenges } = await readAdminChallenge(req);
  const users = await collection("users");
  const filter = { id: user.id, role: "ADMIN", active: true, sessionVersion: user.sessionVersion ?? { $in: [null, 0] } };
  let recoveryCodes;
  if (!user.mfaSecret) {
    if (!challenge.setupSecret) throw new ApiError("Restart sign in.", 401);
    const secret = decrypt(challenge.setupSecret);
    const step = adminTotpStep(secret, code);
    if (step === null) throw new ApiError("Incorrect authenticator code.", 400);
    recoveryCodes = Array.from({ length: 10 }, () => crypto.randomBytes(16).toString("hex"));
    const result = await users.updateOne({ ...filter, mfaSecret: { $exists: false } }, {
      $set: { mfaSecret: encrypt(secret), mfaLastStep: step, mfaRecoveryHashes: recoveryCodes.map(hash) }
    });
    if (!result.modifiedCount) throw new ApiError("Enrollment changed. Restart sign in.", 409);
  } else {
    const step = adminTotpStep(decrypt(user.mfaSecret), code);
    let result;
    if (step !== null) {
      result = await users.updateOne({ ...filter, mfaLastStep: { $lt: step } }, { $set: { mfaLastStep: step } });
    } else if (/^[a-f0-9]{32}$/.test(String(code))) {
      result = await users.updateOne({ ...filter, mfaRecoveryHashes: hash(code) }, { $pull: { mfaRecoveryHashes: hash(code) } });
    }
    if (!result?.modifiedCount) throw new ApiError("Invalid or already used code.", 400);
  }
  const consumed = await challenges.deleteOne({ _id: challenge._id });
  if (!consumed.deletedCount) throw new ApiError("Admin verification already used.", 401);
  return { user, recoveryCodes };
}
