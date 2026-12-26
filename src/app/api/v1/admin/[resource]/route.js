import { paymentConfigured } from "@/lib/payments";
import { cloudinaryConfigured } from "@/lib/cloudinary.mjs";
import { db, getMongoDb } from "@/db";
import { users, merchants, offers, claims, cities, categories, auditLogs, subscriptions } from "@/db/schema";
import { and, eq, gte, lte, ilike, or, desc, sql } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, str, audit, getSetting, setSetting } from "@/lib/http";
import { getSession, hashPassword } from "@/lib/auth";
import { offerQuery, shapeOffer, claimQuery } from "@/lib/queries";
import { PLAN_DEFAULTS } from "@/lib/constants";

export const runtime = "nodejs";

const hasCustomerPhone = ({ customerPhone }) => typeof customerPhone === "string" && customerPhone.trim() !== "" && !customerPhone.startsWith("deleted-");

export const GET = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { resource } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const now = new Date();

  switch (resource) {
    case "stats": {
      const raw = await getMongoDb();
      const count = (table, query = {}) => raw.collection(table).countDocuments(query);
      const [customers, totalShops, verified, pending, totalOffers, review, active, totalClaims, waiting, redeemed, revenue] = await Promise.all([
        raw.collection("claims").aggregate([
          { $match: { customerPhone: { $type: "string", $regex: /\S/, $not: /^deleted-/ } } },
          { $group: { _id: "$customerPhone" } }, { $count: "n" },
        ]).next(),
        count("merchants"), count("merchants", { verified: true }), count("merchants", { status: "PENDING" }),
        count("offers"), count("offers", { status: "PENDING_REVIEW" }),
        count("offers", { status: "APPROVED", startsAt: { $lte: now }, expiresAt: { $gte: now } }),
        count("claims"), count("claims", { status: "PENDING" }), count("claims", { status: "REDEEMED" }),
        raw.collection("subscriptions").aggregate([
          { $match: { status: "ACTIVE" } }, { $group: { _id: null, total: { $sum: "$price" } } },
        ]).next(),
      ]);
      const paymentsEnabled = await getSetting("paymentsEnabled", false);
      const pendingOffers = (await offerQuery().where(eq(offers.status, "PENDING_REVIEW")).orderBy(desc(offers.createdAt)).limit(5)).map((r) => shapeOffer(r));
      const recentClaims = await claimQuery().orderBy(desc(claims.claimedAt)).limit(6);
      return ok({
        stats: {
          customers: customers?.n ?? 0, merchants: totalShops, verifiedMerchants: verified, pendingMerchants: pending,
          offers: totalOffers, pendingOffers: review, activeOffers: active, claims: totalClaims,
          pendingClaims: waiting, redeemedClaims: redeemed, mrr: revenue?.total ?? 0,
          paymentsEnabled,
        },
        pendingOffers,
        recentClaims,
      });
    }
    case "merchants": {
      const conds = [];
      if (sp.get("status") && sp.get("status") !== "ALL") conds.push(eq(merchants.status, sp.get("status")));
      if (sp.get("q")) conds.push(or(ilike(merchants.businessName, `%${sp.get("q")}%`), ilike(merchants.ownerName, `%${sp.get("q")}%`), ilike(merchants.email, `%${sp.get("q")}%`)));
      if (sp.get("city")) conds.push(eq(cities.slug, sp.get("city")));
      const rows = await db
        .select({
          id: merchants.id, businessName: merchants.businessName, ownerName: merchants.ownerName, phone: merchants.phone,
          email: merchants.email, address: merchants.address, description: merchants.description, status: merchants.status,
          verified: merchants.verified, plan: merchants.plan, createdAt: merchants.createdAt, coverUrl: merchants.coverUrl, propertyPhotos: merchants.propertyPhotos,
          lat: merchants.lat, lng: merchants.lng, catName: categories.name, cityName: cities.name,
        })
        .from(merchants)
        .innerJoin(categories, eq(merchants.categoryId, categories.id))
        .innerJoin(cities, eq(merchants.cityId, cities.id))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(merchants.createdAt));
      const oc = await db.select({ mid: offers.merchantId, n: sql`count(*)::int` }).from(offers).groupBy(offers.merchantId);
      const cc = await db.select({ mid: claims.merchantId, n: sql`count(*)::int` }).from(claims).groupBy(claims.merchantId);
      const oMap = Object.fromEntries(oc.map((x) => [x.mid, x.n]));
      const cMap = Object.fromEntries(cc.map((x) => [x.mid, x.n]));
      const visits = await (await getMongoDb()).collection("shop_visits").aggregate([
        { $match: { merchantId: { $in: rows.map(r => r.id) }, status: "ESTIMATED_VISIT" } },
        { $group: { _id: "$merchantId", count: { $sum: 1 } } },
      ]).toArray();
      const totals = new Map(visits.map(v => [v._id, v.count]));
      return ok({ merchants: rows.map((r) => ({ ...r, visits: totals.get(r.id) ?? 0, offerCount: oMap[r.id] || 0, claimCount: cMap[r.id] || 0 })) });
    }
    case "offers": {
      const conds = [];
      const st = sp.get("status");
      if (st === "LIVE") conds.push(eq(offers.status, "APPROVED"), lte(offers.startsAt, now), gte(offers.expiresAt, now));
      else if (st === "EXPIRED") conds.push(lte(offers.expiresAt, now));
      else if (st === "FEATURED") conds.push(eq(offers.featured, true));
      else if (st && st !== "ALL") conds.push(eq(offers.status, st));
      if (sp.get("q")) conds.push(or(ilike(offers.title, `%${sp.get("q")}%`), ilike(merchants.businessName, `%${sp.get("q")}%`)));
      if (sp.get("city")) conds.push(eq(cities.slug, sp.get("city")));
      const rows = await offerQuery().where(conds.length ? and(...conds) : undefined).orderBy(desc(offers.createdAt)).limit(300);
      return ok({ offers: rows.map((r) => shapeOffer(r)) });
    }
    case "claims": {
      const conds = [];
      if (sp.get("status") && sp.get("status") !== "ALL") conds.push(eq(claims.status, sp.get("status")));
      if (sp.get("q")) conds.push(or(ilike(claims.customerName, `%${sp.get("q")}%`), ilike(claims.customerPhone, `%${sp.get("q")}%`), ilike(claims.claimId, `%${sp.get("q")}%`), ilike(merchants.businessName, `%${sp.get("q")}%`)));
      if (sp.get("from")) conds.push(gte(claims.claimedAt, new Date(sp.get("from"))));
      if (sp.get("to")) conds.push(lte(claims.claimedAt, new Date(new Date(sp.get("to")).getTime() + 86400000)));
      const rows = await claimQuery().where(conds.length ? and(...conds) : undefined).orderBy(desc(claims.claimedAt)).limit(400);
      return ok({ claims: rows });
    }
    case "customers": {
      const rows = await claimQuery().orderBy(desc(claims.claimedAt)).limit(2000);
      const byPhone = new Map();
      for (const r of rows) {
        if (!hasCustomerPhone(r)) continue;
        const cur = byPhone.get(r.customerPhone) || { phone: r.customerPhone, name: r.customerName, claims: 0, redeemed: 0, rejected: 0, lastClaim: r.claimedAt, businesses: new Set() };
        cur.claims++;
        if (r.status === "REDEEMED") cur.redeemed++;
        if (r.status === "REJECTED") cur.rejected++;
        cur.businesses.add(r.businessName);
        byPhone.set(r.customerPhone, cur);
      }
      let list = [...byPhone.values()].map((c) => ({ ...c, businesses: [...c.businesses] }));
      const q = (sp.get("q") || "").toLowerCase();
      if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
      return ok({ customers: list });
    }
    case "users": {
      const rows = await db
        .select({ id: users.id, name: users.name, email: users.email, role: users.role, adminRole: users.adminRole, active: users.active, createdAt: users.createdAt, businessName: merchants.businessName })
        .from(users).leftJoin(merchants, eq(merchants.userId, users.id)).orderBy(desc(users.createdAt));
      return ok({ users: rows });
    }
    case "audit": {
      const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(150);
      return ok({ logs: rows });
    }
    case "subscriptions": {
      const raw = await getMongoDb();
      const rows = await raw.collection("subscriptions").find({}, { projection: {
        _id: 0, id: 1, merchantId: 1, plan: 1, price: 1, status: 1, startedAt: 1, expiresAt: 1, paymentRef: 1
      } }).sort({ createdAt: -1 }).limit(200).toArray();
      return ok({ subscriptions: rows });
    }
    case "settings": {
      return ok({
        plans: await getSetting("plans", PLAN_DEFAULTS),
        paymentsEnabled: await getSetting("paymentsEnabled", false),
        razorpayConfigured: paymentConfigured(),
        fcmConfigured: !!process.env.FCM_SERVER_KEY,
        cloudinaryConfigured: cloudinaryConfigured(),
      });
    }
    case "fraud": {
      const rows = await claimQuery().orderBy(desc(claims.claimedAt)).limit(2000);
      const byPhone = new Map();
      for (const r of rows) {
        if (!hasCustomerPhone(r)) continue;
        const cur = byPhone.get(r.customerPhone) || { phone: r.customerPhone, name: r.customerName, total: 0, day: 0, rejected: 0, offers: [] };
        cur.total++;
        if (Date.now() - new Date(r.claimedAt).getTime() < 86400000) cur.day++;
        if (r.status === "REJECTED") cur.rejected++;
        cur.offers.push({ title: r.offerTitle, business: r.businessName, status: r.status, at: r.claimedAt });
        byPhone.set(r.customerPhone, cur);
      }
      const flags = [...byPhone.values()]
        .map((c) => ({ ...c, reasons: [c.day >= 3 ? `${c.day} claims in 24h` : null, c.total >= 5 ? `${c.total} total claims` : null, c.rejected >= 2 ? `${c.rejected} rejected claims` : null].filter(Boolean) }))
        .filter((c) => c.reasons.length)
        .sort((a, b) => b.day - a.day);
      const reviews = await (await getMongoDb()).collection("fraud_reviews")
        .find({ _id: { $in: flags.map(f => f.phone) } }).toArray();
      const reviewByPhone = new Map(reviews.map(r => [r._id, r]));
      return ok({ flags: flags.map(f => ({ ...f, reviewedAt: reviewByPhone.get(f.phone)?.reviewedAt ?? null })) });
    }
    default:
      throw new ApiError("Not found", 404);
  }
});

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { resource } = await ctx.params;
  if (resource === "fraud") {
    const b = await readBody(req);
    const phone = String(b.phone || "");
    if (!/^\d{10}$/.test(phone)) throw new ApiError("Invalid phone.");
    const note = str(b.note, { min: 3, max: 500, label: "Review note" });
    const raw = await getMongoDb();
    if (!await raw.collection("claims").findOne({ customerPhone: phone }, { projection: { _id: 1 } }))
      throw new ApiError("Claim history not found.", 404);
    await raw.collection("fraud_reviews").updateOne({ _id: phone }, { $set: { note, reviewedBy: session.uid, reviewedAt: new Date() } }, { upsert: true });
    await audit(session, "REVIEW_FRAUD_SIGNAL", "fraud", "review", {});
    return ok({ ok: true });
  }
  if (resource !== "settings") throw new ApiError("Not found", 404);
  const b = await readBody(req);
  if (b.paymentsEnabled === true && !paymentConfigured()) throw new ApiError("Configure Razorpay and webhook credentials first.");
  if (b.plans) {
    const plans = b.plans.map((p) => ({
      code: String(p.code), name: str(p.name, { min: 2, max: 20, label: "Plan name" }),
      price: Math.max(0, Math.min(100000, Number(p.price) || 0)),
      offerLimit: Math.max(1, Math.min(100, Number(p.offerLimit) || 1)),
      featuredEligible: !!p.featuredEligible, perks: Array.isArray(p.perks) ? p.perks.slice(0, 6).map((x) => String(x).slice(0, 60)) : [],
    }));
    await setSetting("plans", plans);
  }
  if (b.paymentsEnabled != null) await setSetting("paymentsEnabled", !!b.paymentsEnabled);
  await audit(session, "UPDATE_SETTINGS", "settings", "platform", { paymentsEnabled: b.paymentsEnabled, plansEdited: !!b.plans });
  return ok({ ok: true });
});

export const POST = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { resource } = await ctx.params;
  if (resource === "users") {
    const b = await readBody(req);
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError("Enter a valid email.");
    if (String(b.password || "").length < 8) throw new ApiError("Password must be at least 8 characters.");
    const adminRole = b.adminRole ?? "SUPER";
    if (!["SUPER", "MODERATOR", "SUPPORT", "FINANCE"].includes(adminRole)) throw new ApiError("Invalid admin role.");
    const role = "ADMIN";
    const [dupe] = await db.select().from(users).where(eq(users.email, email));
    if (dupe) throw new ApiError("A user with this email already exists.");
    const [row] = await db.insert(users).values({ name: str(b.name, { min: 3, max: 60, label: "Name" }), email, passwordHash: hashPassword(b.password), role, adminRole, mustChangePassword: true }).returning({ id: users.id, name: users.name, email: users.email, role: users.role });
    await audit(session, "CREATE_TEAM_MEMBER", "user", row.id, { role });
    return ok({ user: row }, 201);
  }
  throw new ApiError("Not found", 404);
});