import { isAllowedImage } from "@/lib/image-policy.mjs";
import { beginAuthRateLimit, limitLocalAuth } from "@/lib/auth-rate-limit";
import { createCsrfToken, verifyCsrfToken, csrfBinding } from "@/lib/csrf.mjs";
import { createAdminChallenge, adminSetup, completeAdminMfa, challengeCookie, challengeOptions } from "@/lib/admin-mfa";
import { recoverPassword } from "@/lib/password-recovery";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { customers, users, merchants, cities, categories } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, rateLimit, clientIp, str, notify, audit, requireAuth } from "@/lib/http";
import { getSession, getMerchantFor, verifyPassword, hashPassword, setSessionCookie, clearSessionCookies } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/constants";
import { isOtpVerificationSkipped, sendEmailOtp, verifyEmailOtp } from "@/lib/otp";

export const runtime = "nodejs";

const publicUser = (user) => ({
  uid: user.id, name: user.name, email: user.email, username: user.username,
  phone: user.phone, role: user.role, phoneVerified: user.phoneVerified, mustChangePassword: user.mustChangePassword,
  emailVerified: user.emailVerified,
});

async function findLoginUser(identifier, roles) {
  const value = String(identifier || "").trim().toLowerCase();
  const table = roles.includes("CUSTOMER") ? customers : users;
  const rows = await db.select().from(table).where(roles.includes("CUSTOMER")
    ? eq(table.email, value)
    : roles.includes("ADMIN") ? eq(table.username, value) : eq(table.email, value));
  return rows.find((user) => roles.includes(user.role));
}

async function passwordLogin(req, identifier, password, roles) {
  const user = await findLoginUser(identifier, roles);
  const now = new Date();
  if (!user || (user.lockedUntil && new Date(user.lockedUntil) > now) || !verifyPassword(String(password || ""), user.passwordHash || "")) {
    if (user) {
      const attempts = Number(user.failedLoginAttempts || 0) + 1;
      const table = roles.includes("CUSTOMER") ? customers : users;
      await db.update(table).set({
        failedLoginAttempts: attempts >= 5 ? 0 : attempts,
        lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60000) : null,
      }).where(eq(table.id, user.id));
    }
    throw new ApiError("Incorrect credentials.", 401);
  }
  if (!user.active || user.status === "SUSPENDED") throw new ApiError("This account is disabled.", 403);
  if (user.role === "MERCHANT") {
    const merchant = await getMerchantFor({ uid: user.id });
    if (!merchant || merchant.status === "REJECTED") throw new ApiError("Your merchant account is unavailable.", 403);
  }
  const email = String(user.email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError("A valid email address is required for sign-in verification.", 403);
  await sendEmailOtp(email, `login-${user.role.toLowerCase()}`, user.id, user.sessionVersion || 0);
  return ok({ requiresOtp: true, email, role: user.role });
}

async function finishLogin(req, user) {
  const table = user.role === "CUSTOMER" ? customers : users;
  await db.update(table).set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), emailVerified: true }).where(eq(table.id, user.id));
  const res = NextResponse.json({ user: publicUser(user), merchant: user.role === "MERCHANT" ? await getMerchantFor({ uid: user.id }) : null });
  await setSessionCookie(res, req, { uid: user.id, role: user.role, sessionVersion: user.sessionVersion || 0 });
  return res;
}

export const GET = handle(async (req, ctx) => {
  const { action } = await ctx.params;
  if (action !== "me") throw new ApiError("Not found", 404);
  const sessions = await Promise.all(["ADMIN", "MERCHANT", "CUSTOMER"].map((role) => getSession(req, [role])));
  const session = sessions.find(Boolean);
  const res = NextResponse.json({
    user: session || null,
    merchant: session?.role === "MERCHANT" ? await getMerchantFor(session) : null,
  }, { headers: { "Cache-Control": "no-store" } });
  const binding = csrfBinding(req.cookies);
  if (!(await verifyCsrfToken(req.cookies.get("dl_csrf")?.value, binding))) {
    res.cookies.set("dl_csrf", await createCsrfToken(binding), {
      httpOnly: false, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: 86400,
    });
  }
  return res;
});

export const POST = handle(async (req, ctx) => {
  const { action } = await ctx.params;
  if (!["forgot-password", "reset-password", "logout", "admin-mfa-setup", "admin-mfa-verify", "customer-login", "merchant-login", "admin-login", "login", "customer-register", "customer-otp", "login-otp", "merchant-register", "register", "change-password"].includes(action)) throw new ApiError("Not found", 404);
  if (action === "logout") return clearSessionCookies(NextResponse.json({ ok: true }), req);
  const localScope = await beginAuthRateLimit(req, action);
  const b = await readBody(req);
  if (localScope) await limitLocalAuth(req, action, b);
  if (action === "forgot-password" || action === "reset-password") return recoverPassword(action, b);
  if (action === "admin-mfa-setup") return Response.json(await adminSetup(req), {
    headers: { "Cache-Control": "no-store" },
  });
  if (action === "admin-mfa-verify") {
    const { user, recoveryCodes } = await completeAdminMfa(req, String(b.code || "").trim());
    const res = NextResponse.json({ ok: true, recoveryCodes, mustChangePassword: Boolean(user.mustChangePassword) });
    await setSessionCookie(res, req, { uid: user.id, role: "ADMIN", sessionVersion: user.sessionVersion || 0, mfaVerified: true });
    res.cookies.set(challengeCookie, "", { ...challengeOptions(), maxAge: 0 });
    await audit({ uid: user.id, name: user.name }, "ADMIN_MFA_VERIFIED", "user", user.id);
    return res;
  }
  if (action === "customer-login") return passwordLogin(req, b.email, b.password, ["CUSTOMER"]);
  if (action === "merchant-login") return passwordLogin(req, b.email, b.password, ["MERCHANT"]);
  if (action === "admin-login") return passwordLogin(req, b.username, b.password, ["ADMIN"]);
  if (action === "login") return passwordLogin(req, b.email, b.password, ["MERCHANT", "ADMIN"]);

  if (action === "customer-register") {
    const name = str(b.name, { min: 2, max: 60, label: "Full name" });
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) throw new ApiError("Enter a valid email address.");
    const phone = normalizePhone(b.phone);
    if (!isValidPhone(phone)) throw new ApiError("Enter a valid 10-digit Indian mobile number.");
    if (String(b.password || "").length < 8) throw new ApiError("Password must be at least 8 characters.");
    const [existingEmail, existingPhone] = await Promise.all([
      db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)),
      db.select({ id: customers.id }).from(customers).where(eq(customers.phone, phone)),
    ]);
    if (existingEmail.length || existingPhone.length) throw new ApiError("An account with this email or mobile number already exists.");
    const skipOtp = isOtpVerificationSkipped();
    const [user] = await db.insert(customers).values({
      name, email, phone, passwordHash: hashPassword(b.password), role: "CUSTOMER",
      active: skipOtp, status: skipOtp ? "ACTIVE" : "PENDING", phoneVerified: false, emailVerified: skipOtp,
    }).returning();
    if (skipOtp) {
      const res = NextResponse.json({ user: publicUser(user), requiresOtp: false }, { status: 201 });
      await setSessionCookie(res, req, { uid: user.id, role: "CUSTOMER", sessionVersion: user.sessionVersion || 0 });
      return res;
    }
    try { await sendEmailOtp(email, "registration", user.id, user.sessionVersion || 0); }
    catch (error) {
      await db.delete(customers).where(eq(customers.id, user.id));
      throw error;
    }
    return ok({ requiresOtp: true, email, userId: user.id }, 201);
  }

  if (action === "customer-otp") {
    const email = String(b.email || "").trim().toLowerCase();
    await rateLimit(`otp:registration:${email}:${clientIp(req)}`, 3, 10 * 60000);
    if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(String(b.code || ""))) throw new ApiError("Invalid verification code.");
    if (b.code) {
      const challenge = await verifyEmailOtp(email, b.code);
      const [user] = await db.select().from(customers).where(eq(customers.id, challenge.subjectId));
      if (!user || String(user.email || "").trim().toLowerCase() !== email || user.status === "SUSPENDED") throw new ApiError("Registration not found.", 404);
      await db.update(customers).set({ active: true, status: "ACTIVE", emailVerified: true }).where(eq(customers.id, user.id));
      const res = NextResponse.json({ user: publicUser({ ...user, active: true, status: "ACTIVE", emailVerified: true }) });
      await setSessionCookie(res, req, { uid: user.id, role: "CUSTOMER", sessionVersion: user.sessionVersion || 0 });
      return res;
    }
    throw new ApiError("Request a new code by restarting registration.", 400);
  }

  if (action === "login-otp") {
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(String(b.code || "")) || !["CUSTOMER", "MERCHANT", "ADMIN"].includes(b.role)) {
      throw new ApiError("Invalid verification code.", 400);
    }
    await rateLimit(`otp:${b.role}:${email}:${clientIp(req)}`, 5, 10 * 60000);
    const challenge = await verifyEmailOtp(email, b.code, `login-${b.role.toLowerCase()}`);
    const table = b.role === "CUSTOMER" ? customers : users;
    const [user] = await db.select().from(table).where(eq(table.id, challenge.subjectId));
    if (!user || String(user.email || "").trim().toLowerCase() !== email || user.role !== b.role || !user.active || user.status === "SUSPENDED" || Number(user.sessionVersion || 0) !== Number(challenge.sessionVersion || 0)) {
      throw new ApiError("Sign-in could not be completed. Start again.", 401);
    }
    if (user.role === "MERCHANT") {
      const merchant = await getMerchantFor({ uid: user.id });
      if (!merchant || merchant.status === "REJECTED") throw new ApiError("Your merchant account is unavailable.", 403);
    }
    if (user.role === "ADMIN") {
      const token = await createAdminChallenge(user);
      const res = NextResponse.json({ requiresMfa: true });
      res.cookies.set(challengeCookie, token, challengeOptions());
      return res;
    }
    return finishLogin(req, user);
  }

  if (action === "merchant-register" || action === "register") {
    const businessName = str(b.businessName, { min: 3, max: 90, label: "Business name" });
    const ownerName = str(b.ownerName, { min: 3, max: 60, label: "Owner name" });
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError("Enter a valid email address.");
    if (password.length < 8) throw new ApiError("Password must be at least 8 characters.");
    if (!isValidPhone(b.phone)) throw new ApiError("Enter a valid 10-digit Indian mobile number.");
    const phone = normalizePhone(b.phone);
    if ((await db.select({ id: users.id }).from(users).where(eq(users.email, email))).length) throw new ApiError("An account with this email already exists.");
    const [merchantPhoneMatch, customerPhoneMatch] = await Promise.all([
      db.select({ id: users.id }).from(users).where(eq(users.phone, phone)),
      db.select({ id: customers.id }).from(customers).where(eq(customers.phone, phone)),
    ]);
    if (merchantPhoneMatch.length || customerPhoneMatch.length) {
      throw new ApiError("An account with this mobile number already exists. Use a different number or sign in.");
    }
    const [city] = await db.select().from(cities).where(eq(cities.id, Number(b.cityId)));
    const [cat] = await db.select().from(categories).where(eq(categories.id, Number(b.categoryId)));
    if (!city || !cat) throw new ApiError("Select a valid city and category.");
    for (const url of [b.logoUrl, b.coverUrl]) {
      if (url && !isAllowedImage(url)) throw new ApiError("Choose a valid business image.");
    }
    let user;
    try {
      [user] = await db.insert(users).values({ name: ownerName, email, phone, passwordHash: hashPassword(password), role: "MERCHANT", status: "PENDING" }).returning();
    } catch (error) {
      if (error?.code === 11000 || error?.code === "11000") {
        throw new ApiError("An account with this email or mobile number already exists. Use different details or sign in.");
      }
      throw error;
    }
    const [merchant] = await db.insert(merchants).values({
      userId: user.id, businessName, ownerName, phone, email, categoryId: cat.id, cityId: city.id,
      areaId: b.areaId ? Number(b.areaId) : null, address: str(b.address, { min: 8, max: 220, label: "Business address" }),
      description: str(b.description || "", { max: 600, label: "Description" }), logoUrl: b.logoUrl || null, coverUrl: b.coverUrl || null,
      lat: Number(b.lat) || city.lat, lng: Number(b.lng) || city.lng, status: "PENDING",
    }).returning();
    await notify({ audience: "ADMINS", title: "New merchant registration", body: `${businessName} (${city.name}) is awaiting verification.`, type: "SYSTEM" });
    await audit({ uid: user.id, name: ownerName }, "REGISTER_MERCHANT", "merchant", merchant.id, { businessName });
    const res = NextResponse.json({ user: publicUser(user), pending: true, merchant }, { status: 201 });
    await setSessionCookie(res, req, { uid: user.id, role: "MERCHANT", sessionVersion: user.sessionVersion || 0 });
    return res;
  }

  if (action === "change-password") {
    const session = requireAuth(await getSession(req), ["CUSTOMER", "MERCHANT", "ADMIN"]);
    const accountTable = session.role === "CUSTOMER" ? customers : users;
    const user = (await db.select().from(accountTable).where(eq(accountTable.id, session.uid)))[0];
    if (!user || !verifyPassword(String(b.currentPassword || ""), user.passwordHash || "")) throw new ApiError("Current password is incorrect.", 401);
    if (String(b.newPassword || "").length < 8) throw new ApiError("New password must be at least 8 characters.");
    await db.update(accountTable).set({ passwordHash: hashPassword(b.newPassword), mustChangePassword: false, sessionVersion: Number(user.sessionVersion || 0) + 1 }).where(eq(accountTable.id, user.id));
    return ok({ ok: true });
  }
  throw new ApiError("Not found", 404);
});
