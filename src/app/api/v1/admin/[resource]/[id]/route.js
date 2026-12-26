import { publish } from "@/lib/store-alerts.mjs";
import { profileChanges } from "@/lib/merchant-profile";
import { visitReport } from "@/lib/shop-visits.mjs";
import { db, getMongoDb } from "@/db";
import { users, merchants, offers, cities } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, str, audit, notify, getSetting } from "@/lib/http";
import { getSession } from "@/lib/auth";
import { PLAN_DEFAULTS } from "@/lib/constants";

export const runtime = "nodejs";

export const GET = handle(async (req, ctx) => {
  requireAuth(await getSession(req), ["ADMIN"]);
  const { resource, id } = await ctx.params;
  if (resource !== "merchants") throw new ApiError("Not found.", 404);
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, Number(id)));
  if (!merchant) throw new ApiError("Merchant not found.", 404);
  const [city] = await db.select().from(cities).where(eq(cities.id, merchant.cityId));
  const report = await visitReport(await getMongoDb(), merchant.id);
  return ok({ merchant: { ...merchant, cityName: city?.name }, report });
});

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { resource, id } = await ctx.params;
  const b = await readBody(req);

  if (resource === "merchants") {
    const [m] = await db.select().from(merchants).where(eq(merchants.id, Number(id)));
    if (!m) throw new ApiError("Merchant not found.", 404);
    if (b.action === "editProfile") {
      const changes = await profileChanges(b, m);
      await db.update(merchants).set(changes).where(eq(merchants.id, m.id));
      await audit(session, "EDIT_MERCHANT_PROFILE", "merchant", m.id, { businessName: changes.businessName ?? m.businessName });
      return ok({ ok: true });
    }
    const map = {
      approve: { status: "APPROVED", verified: true },
      reject: { status: "REJECTED", verified: false },
      suspend: { status: "SUSPENDED", verified: false },
      restore: { status: "APPROVED", verified: true },
    };
    const update = map[b.action];
    if (!update) throw new ApiError("Unknown action.");
    if (b.action === "reject") update.rejectionReason = str(b.reason || "Details could not be verified", { max: 200 });
    await db.update(merchants).set({ ...update, updatedAt: new Date() }).where(eq(merchants.id, m.id));
    const msg = {
      approve: "Your business is verified ✅ You can now publish offers on OfferA.",
      reject: `Verification declined: ${update.rejectionReason || "details could not be verified"}.`,
      suspend: "Your business has been suspended. Contact support.",
      restore: "Your business is active again ✅",
    }[b.action];
    await notify({ audience: "MERCHANT", merchantId: m.id, title: "Account update", body: msg, type: "SYSTEM" });
    await audit(session, `${b.action.toUpperCase()}_MERCHANT`, "merchant", m.id, { businessName: m.businessName });
    return ok({ ok: true });
  }

  if (resource === "offers") {
    const [o] = await db.select().from(offers).where(eq(offers.id, Number(id)));
    if (!o) throw new ApiError("Offer not found.", 404);
    const [m] = await db.select().from(merchants).where(eq(merchants.id, o.merchantId));
    let update = {};
    let note = "";
    if (b.action === "approve") {
      if (m.status !== "APPROVED") throw new ApiError("Verify the merchant before approving their offers.", 409);
      update = { status: "APPROVED", rejectionReason: null };
      note = new Date(o.startsAt) > new Date() ? o.title + " is approved and scheduled." : o.title + " is approved and live.";
    } else if (b.action === "reject") {
      update = { status: "REJECTED", rejectionReason: str(b.reason, { min: 6, max: 300, label: "Rejection reason" }), featured: false };
      note = `“${o.title}” was rejected: ${update.rejectionReason}`;
    } else if (b.action === "feature") {
      const plans = await getSetting("plans", PLAN_DEFAULTS);
      const plan = plans.find((p) => p.code === m.plan);
      if (!plan?.featuredEligible && !b.force) {
        throw new ApiError(`${m.businessName} is on the ${m.plan} plan, which is not featured-eligible. Use override to feature anyway.`, 409, { code: "NOT_ELIGIBLE" });
      }
      update = { featured: true, featuredOrder: Number(b.featuredOrder) || 9, featuredUntil: b.featuredUntil ? new Date(b.featuredUntil) : null };
      if (b.force && !plan?.featuredEligible) note = `“${o.title}” was featured on the homepage (plan override).`;
    } else if (b.action === "unfeature") {
      update = { featured: false, featuredOrder: 0, featuredUntil: null };
    } else if (b.action === "disable") {
      update = { status: "PAUSED", featured: false, rejectionReason: str(b.reason || "Disabled by moderator", { max: 200 }) };
      note = `“${o.title}” was disabled by our moderation team: ${update.rejectionReason}`;
    } else if (b.action === "expire") {
      update = { expiresAt: new Date(), featured: false };
    } else if (b.action === "edit") {
      if (b.title) update.title = str(b.title, { min: 6, max: 120, label: "Title" });
      if (b.description != null) update.description = str(b.description, { max: 2000 });
      if (b.expiresAt) update.expiresAt = new Date(b.expiresAt);
      if (b.terms != null) update.terms = str(b.terms, { max: 2000 });
    } else {
      throw new ApiError("Unknown action.");
    }
    update.updatedAt = new Date();
    if (b.action === "approve") {
      if (!await publish(await getMongoDb(), o, update)) throw new ApiError("Offer changed. Refresh and try again.", 409);
    } else await db.update(offers).set(update).where(eq(offers.id, o.id));
    if (note) await notify({ audience: "MERCHANT", merchantId: o.merchantId, title: "Offer moderation update", body: note, type: "OFFER" });
    await audit(session, `${b.action.toUpperCase()}_OFFER`, "offer", o.id, { title: o.title, reason: b.reason || null, force: !!b.force });
    return ok({ ok: true });
  }

  if (resource === "users") {
    if (session.role !== "ADMIN") throw new ApiError("Only admins can manage team accounts.", 403);
    const uid = Number(id);
    if (uid === session.uid) throw new ApiError("You cannot modify your own account.");
    if (b.adminRole !== undefined) {
      if (!["SUPER", "MODERATOR", "SUPPORT", "FINANCE"].includes(b.adminRole)) throw new ApiError("Invalid admin role.");
      const target = await (await getMongoDb()).collection("users").findOne({ id: uid, role: "ADMIN" });
      if (!target) throw new ApiError("Admin not found.", 404);
      await db.update(users).set({ adminRole: b.adminRole, sessionVersion: Number(target.sessionVersion || 0) + 1 }).where(eq(users.id, uid));
      await audit(session, "UPDATE_ADMIN_ROLE", "user", uid, { adminRole: b.adminRole });
      return ok({ ok: true });
    }
    await db.update(users).set({ active: !!b.active }).where(eq(users.id, uid));
    await audit(session, b.active ? "ENABLE_USER" : "DISABLE_USER", "user", uid);
    return ok({ ok: true });
  }

  throw new ApiError("Not found", 404);
});