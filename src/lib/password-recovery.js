import { after } from "next/server";
import { getMongoDb } from "@/db/query";
import { hashPassword } from "@/lib/auth";
import { ApiError, ok, rateLimit } from "@/lib/http";
import { sendEmailOtp, verifyEmailOtp } from "@/lib/otp";

export async function recoverPassword(action, body) {
  const { role, code, newPassword } = body;
  const identifier = String(body.identifier || "").trim().toLowerCase();
  if (!["CUSTOMER", "MERCHANT", "ADMIN"].includes(role) || !identifier || identifier.length > 254 ||
      (role !== "ADMIN" && !/^\S+@\S+\.\S+$/.test(identifier))) {
    throw new ApiError("Enter your registered email or admin username.");
  }
  const purpose = "reset-" + role.toLowerCase();
  const accounts = (await getMongoDb()).collection(role === "CUSTOMER" ? "customers" : "users");
  const filter = { role, active: true, status: { $ne: "SUSPENDED" },
    [role === "ADMIN" ? "username" : "email"]: identifier };
  const lookup = () => accounts.findOne(filter, { projection: { email: 1, sessionVersion: 1 } });

  if (action === "forgot-password") {
    await rateLimit(purpose + ":" + identifier, 3, 10 * 60000);
    // Keep the response independent of account existence and SMTP timing.
    after(async () => {
      try {
        const user = await lookup();
        if (!user?.email || /@(dealora\.demo|example\.com)$/i.test(user.email)) return;
        await sendEmailOtp(user.email, purpose, String(user._id), user.sessionVersion ?? 0);
      } catch {
        console.error("Password reset email delivery failed", role);
      }
    });
    return ok({ ok: true });
  }

  if (typeof newPassword !== "string" || newPassword.length < 8 || Buffer.byteLength(newPassword) > 72)
    throw new ApiError("Use at least 8 characters and at most 72 bytes for your password.");
  const invalid = new ApiError("Incorrect or expired code. Check your details or request a new code.", 400);
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw invalid;
  await rateLimit(purpose + ":verify:" + identifier, 5, 5 * 60000);
  const user = await lookup();
  if (!user?.email) throw invalid;
  let challenge;
  try {
    challenge = await verifyEmailOtp(user.email, code, purpose);
  } catch (error) {
    if (error instanceof ApiError) throw invalid;
    throw error;
  }
  const version = user.sessionVersion ?? 0;
  if (challenge.subjectId !== String(user._id) || challenge.sessionVersion !== version) throw invalid;
  const result = await accounts.updateOne(
    { ...filter, _id: user._id, email: user.email, sessionVersion: user.sessionVersion ?? { $exists: false } },
    { $set: { passwordHash: hashPassword(newPassword), failedLoginAttempts: 0, lockedUntil: null,
      mustChangePassword: false, sessionVersion: version + 1 } }
  );
  if (!result.matchedCount) throw invalid;
  return ok({ ok: true });
}
