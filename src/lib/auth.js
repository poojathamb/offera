import { createCsrfToken } from "@/lib/csrf.mjs";
import {
  createSession,
  updateActivity,
  validateSession,
  revokeSession,
  sessionMaxAge,
  hashSessionId,
} from "@/lib/session";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { db } from "@/db";
import { customers, merchants, users } from "@/db/schema";
import { eq } from "@/db/query";

const secretValue = process.env.JWT_SECRET;
const SECRET = new TextEncoder().encode(secretValue || "");
function assertSecret() {
  if (!secretValue || Buffer.byteLength(secretValue) < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes. Use the same secret across server restarts and instances.");
  }
}
export const COOKIES = {
  CUSTOMER: "dl_customer_session",
  MERCHANT: "dl_merchant_session",
  ADMIN: "dl_admin_session",
};

function cookieForRole(role) {
  return COOKIES[role] || null;
}

export async function signSession(payload) {
  assertSecret();
  const maxAge = sessionMaxAge(payload.role);
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(
    `${maxAge}s`
  ).sign(SECRET);
}

async function verifiedCookie(req, role) {
  const token = req.cookies?.get(cookieForRole(role))?.value;
  if (!token) return null;
  assertSecret();
  try {
    const { payload } = await jwtVerify(token, SECRET, {
      algorithms: ["HS256"],
      requiredClaims: ["exp", "iat", "sid", "uid", "role"],
    });
    return payload.role === role ? payload : null;
  } catch {
    return null;
  }
}

export async function customerDeviceSession(req) {
  const payload = await verifiedCookie(req, "CUSTOMER");
  if (!payload?.sid) return null;
  return { sessionIdHash: hashSessionId(payload.sid), expiresAt: new Date(payload.exp * 1000) };
}

export async function getSession(req, expectedRoles, { refresh = true } = {}) {
  try {
    const roles = expectedRoles ?? Object.keys(COOKIES);
    const role = roles.find((r) => Object.hasOwn(COOKIES, r) && req.cookies?.get(COOKIES[r])?.value);
    if (!role) return null;
    const payload = await verifiedCookie(req, role);
    if (!payload || (role === "ADMIN" && payload.amr !== "totp")) return null;

    // Find the associated account
    const accountTable =
      payload.role === "CUSTOMER" ? customers : users;

    const [user] = await db
      .select()
      .from(accountTable)
      .where(eq(accountTable.id, payload.uid));

    if (
      !user ||
      !user.active ||
      user.status === "SUSPENDED" ||
      user.role !== payload.role
    ) {
      return null;
    }

    if (role === "ADMIN" && user.mustChangePassword) {
      const path = new URL(req.url).pathname;
      if (!["/api/v1/auth/me", "/api/v1/auth/change-password", "/api/v1/auth/logout"].includes(path)) return null;
    }

    // Check account-wide session version
    if (
      Number(user.sessionVersion || 0) !==
      Number(payload.sv || 0)
    ) {
      return null;
    }

    // Check account lockout
    if (
      user.lockedUntil &&
      new Date(user.lockedUntil) > new Date()
    ) {
      return null;
    }

    // The conditional write checks expiry and revocation atomically with the refresh.
    const check = refresh ? updateActivity : validateSession;
    if (!(await check(payload))) return null;

    return {
      uid: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      phone: user.phone,
      adminRole: role === "ADMIN" ? (user.adminRole ?? "SUPER") : undefined,
      requestPath: new URL(req.url).pathname,
      requestMethod: req.method,
      mustChangePassword: Boolean(user.mustChangePassword),
      phoneVerified: Boolean(user.phoneVerified),
    };
  } catch {
    return null;
  }
}


export async function getMerchantFor(session) {
  if (!session) return null;
  const [m] = await db.select().from(merchants).where(eq(merchants.userId, session.uid));
  return m || null;
}

export function hashPassword(pw) {
  return bcrypt.hashSync(pw, 10);
}

export function verifyPassword(pw, hash) {
  return bcrypt.compareSync(pw, hash);
}

export function cookieOptions(req) {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase();
  const domain = process.env.NODE_ENV === "production" ? undefined : process.env.SESSION_COOKIE_DOMAIN?.trim();
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(domain ? { domain } : {}),
    secure: process.env.NODE_ENV === "production" || proto === "https",
  };
}

export function sessionCookieOptions(req, maxAge) {
  return { ...cookieOptions(req), maxAge };
}

export function csrfToken() {
  return crypto.randomUUID().replace(/-/g, "");
}


export async function setSessionCookie(res, req, session) {
  if (session.role === "ADMIN" && !session.mfaVerified) throw new Error("Admin MFA required.");
  const maxAge = sessionMaxAge(session.role);

  // Create server-side session in MongoDB
  const sessionId = await createSession(req, session);

  // Generate JWT containing the unique session ID
  const token = await signSession({
    uid: session.uid,
    role: session.role,
    sv: session.sessionVersion || 0,
    sid: sessionId,
    ...(session.role === "ADMIN" && session.mfaVerified ? { amr: "totp" } : {}),
  });

  // Clear cookies belonging to other roles
  for (const [role, name] of Object.entries(COOKIES)) {
    if (role !== session.role) {
      res.cookies.set(name, "", {
        ...cookieOptions(req),
        maxAge: 0,
      });
    }
  }

  // Store authentication cookie
  res.cookies.set(
    cookieForRole(session.role),
    token,
    sessionCookieOptions(req, maxAge)
  );

  // Generate CSRF token
  const tokenValue = await createCsrfToken(cookieForRole(session.role) === "dl_admin_session" ? [token, "", ""].join("|") : session.role === "MERCHANT" ? ["", token, ""].join("|") : ["", "", token].join("|"));

  res.cookies.set("dl_csrf", tokenValue, {
    ...sessionCookieOptions(req, maxAge),
    httpOnly: false,
  });

  return res;
}


export async function clearSessionCookies(res, req) {
  await Promise.all(Object.keys(COOKIES).map(async (role) => {
    const payload = await verifiedCookie(req, role);
    if (payload) await revokeSession(payload);
  }));
  Object.values(COOKIES).forEach((name) => res.cookies.set(name, "", { ...cookieOptions(req), maxAge: 0 }));
  res.cookies.set("dl_csrf", "", { ...cookieOptions(req), httpOnly: false, maxAge: 0 });
  return res;
}

export function clearRoleSessionCookie(res, req, role) {
  const name = cookieForRole(role);
  if (name) res.cookies.set(name, "", { ...cookieOptions(req), maxAge: 0 });
  res.cookies.set("dl_csrf", "", { ...cookieOptions(req), httpOnly: false, maxAge: 0 });
  return res;
}
