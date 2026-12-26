import { createHash } from "node:crypto";
import { getMongoDb } from "@/db/query";
import { clientIp, rateLimit } from "@/lib/http";

const scopedActions = new Set([
  "admin-login", "merchant-login", "customer-login", "login", "login-otp",
  "admin-mfa-setup", "admin-mfa-verify",
]);
const digest = value => createHash("sha256").update(value).digest("hex");

// With no trusted proxy, Next's request does not expose a trustworthy peer IP.
// Keep a coarse limit and isolate local attempts by account or issued challenge.
export async function beginAuthRateLimit(req, action) {
  const ip = clientIp(req);
  const login = action.includes("login");
  if (process.env.NODE_ENV === "development" && ip === "unidentified" && scopedActions.has(action)) {
    await rateLimit(`local-auth-global:${action}`, 60, login ? 5 * 60000 : 10 * 60000);
    return true;
  }
  await rateLimit(`${action}:${ip}`, login ? 10 : 5, login ? 5 * 60000 : 10 * 60000);
  return false;
}

export async function limitLocalAuth(req, action, body) {
  const login = action.includes("login");
  let scope = "invalid";
  if (action.startsWith("admin-mfa-")) {
    const token = req.cookies?.get("offera_admin_challenge")?.value;
    if (typeof token === "string" && /^[a-f0-9]{64}$/.test(token)) {
      const hash = digest(token);
      const challenge = await (await getMongoDb()).collection("admin_mfa_challenges")
        .findOne({ _id: hash, expiresAt: { $gt: new Date() } }, { projection: { _id: 1 } });
      if (challenge) scope = "challenge:" + hash;
    }
  } else {
    const identifier = String(body?.username || body?.email || "").trim().toLowerCase();
    if (identifier && identifier.length <= 254) scope = "account:" + digest(identifier);
  }
  await rateLimit(`local-auth:${action}:${scope}`, login ? 10 : 5, login ? 5 * 60000 : 10 * 60000);
}
