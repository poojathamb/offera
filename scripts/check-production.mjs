import { config } from "dotenv";
import { cloudinaryConfigured } from "../src/lib/cloudinary.mjs";

config({ path: [".env.production.local", ".env.local", ".env.production", ".env"], quiet: true });
const env = process.env;
const issues = [];
if (!/^mongodb(?:\+srv)?:\/\/[^/]+\/[^/?]+(?:\?.*)?$/.test(env.DATABASE_URL || env.MONGODB_URI || "")) issues.push("DATABASE_URL");
if (Buffer.byteLength(env.JWT_SECRET || "") < 32) issues.push("JWT_SECRET");
if (env.MFA_ENCRYPTION_KEY && Buffer.byteLength(env.MFA_ENCRYPTION_KEY) < 32) issues.push("MFA_ENCRYPTION_KEY");
if (env.OTP_SKIP_VERIFICATION === "true") issues.push("OTP_SKIP_VERIFICATION");
if (!env.MAIL_USER || !env.MAIL_APP_PASSWORD) issues.push("mail credentials");
if (!cloudinaryConfigured()) issues.push("CLOUDINARY_URL");
if (!/^(?:[0-9]|10)$/.test(env.TRUSTED_PROXY_HOPS || "0")) issues.push("TRUSTED_PROXY_HOPS");
for (const item of (env.TRUSTED_ORIGINS || "").split(",")) {
  try {
    const origin = new URL(item.trim());
    if (origin.protocol !== "https:" || origin.origin !== item.trim()) throw Error();
  } catch { issues.push("TRUSTED_ORIGINS"); break; }
}
if (issues.length) throw Error("Invalid production configuration for " + issues.join(", "));
