import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getMongoDb } from "@/db/query";
import { ApiError } from "@/lib/http";
import { sendOtpEmail } from "@/lib/mail";

export function isOtpVerificationSkipped() {
  return process.env.NODE_ENV !== "production" && process.env.OTP_SKIP_VERIFICATION === "true";
}

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

export async function sendEmailOtp(email, purpose = "registration", subjectId = null, sessionVersion = null) {
  email = normalizeEmail(email);
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) throw new ApiError("Enter a valid email address.");
  if (email.endsWith("@dealora.demo")) {
    throw new ApiError("Demo addresses cannot receive codes. Use an account registered with a real email.", 400);
  }
  if (!process.env.MAIL_USER || !process.env.MAIL_APP_PASSWORD) {
    throw new ApiError("Email verification is not configured.", 503);
  }
  const code = String(crypto.randomInt(100000, 1000000));
  try {
    await sendOtpEmail(email, code, purpose.startsWith("reset-"));
  } catch {
    console.error(JSON.stringify({ event: "otp_delivery_failed" }));
    try {
      await (await getMongoDb()).collection("ops_health").updateOne(
        { _id: "otp" }, { $set: { lastFailure: new Date() }, $inc: { failures: 1 } }, { upsert: true }
      );
    } catch { /* Preserve the original delivery failure. */ }
    throw new ApiError("Unable to send verification code. Please try again.", 503);
  }
  await (await getMongoDb()).collection("otp_challenges").updateOne(
    { _id: `${purpose}:${email}` },
    { $set: { email, purpose, subjectId, sessionVersion, codeHash: await bcrypt.hash(code, 10), expiresAt: new Date(Date.now() + 5 * 60000), attempts: 0 } },
    { upsert: true }
  );
}

export async function verifyEmailOtp(email, code, purpose = "registration") {
  email = normalizeEmail(email);
  const collection = (await getMongoDb()).collection("otp_challenges");
  const challenge = await collection.findOne({ _id: `${purpose}:${email}`, email, purpose });
  if (!challenge || challenge.expiresAt < new Date()) throw new ApiError("Verification code expired. Request a new one.", 400);
  if ((challenge.attempts || 0) >= 5) throw new ApiError("Too many verification attempts. Request a new code.", 429);
  const valid = await bcrypt.compare(String(code || ""), challenge.codeHash);
  if (!valid) {
    await collection.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    throw new ApiError("Incorrect verification code.", 400);
  }
  const consumed = await collection.deleteOne({ _id: challenge._id, codeHash: challenge.codeHash, attempts: { $lt: 5 } });
  if (!consumed.deletedCount) throw new ApiError("Verification code expired. Request a new one.", 400);
  return challenge;
}
