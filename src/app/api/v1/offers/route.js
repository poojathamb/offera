import { matchingCategoryIds } from "@/lib/category-dedupe.mjs";
import { db } from "@/db";
import { offers, merchants, categories, cities } from "@/db/schema";
import { and, eq, lte, gte, ilike, or, desc } from "@/db/query";
import { handle, ok, readBody, ApiError, str, num, requireAuth, notify, getSetting } from "@/lib/http";import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { offerQuery, shapeOffer, areaMap } from "@/lib/queries";
import { distanceKm, PLAN_DEFAULTS } from "@/lib/constants";
import { validateOfferBody } from "@/lib/offer-validate";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  await ensureSeeded();
  const sp = req.nextUrl.searchParams;
  const areasById = await areaMap();

  if (sp.get("mine") === "1") {
    const session = requireAuth(await getSession(req), ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant profile not found.", 404);
    const conds = [eq(offers.merchantId, m.id)];
    const st = sp.get("status");
    if (st && st !== "ALL") conds.push(eq(offers.status, st));
    const rows = await offerQuery().where(and(...conds)).orderBy(desc(offers.createdAt));
    return ok({ offers: rows.map((r) => shapeOffer(r, areasById[r.mAreaId])) });
  }

  const now = new Date();
  const conds = [
    eq(offers.status, "APPROVED"),
    eq(merchants.status, "APPROVED"),
    lte(offers.startsAt, now),
    gte(offers.expiresAt, now),
  ];
  const city = sp.get("city");
  if (city) conds.push(eq(cities.slug, city));
  const cat = sp.get("category");
  if (cat && cat !== "all") {
    const allCategories = await db.select().from(categories);
    const ids = matchingCategoryIds(allCategories, cat);
    conds.push(ids.length ? or(...ids.map(id => eq(offers.categoryId, id))) : eq(categories.slug, cat));
  }
  const q = (sp.get("q") || "").trim();
  if (q) {
    const like = `%${q}%`;
    conds.push(or(ilike(offers.title, like), ilike(merchants.businessName, like), ilike(categories.name, like), ilike(merchants.address, like)));
  }
  if (sp.get("featured") === "1") conds.push(eq(offers.featured, true));
  const dtype = sp.get("dtype");
  if (dtype) conds.push(eq(offers.discountType, dtype));

  let rows = (await offerQuery().where(and(...conds))).map((r) => shapeOffer(r, areasById[r.mAreaId]));

  if (sp.get("featured") === "1") rows = rows.filter((o) => !o.featuredUntil || new Date(o.featuredUntil) > now);
  if (sp.get("expiring") === "1") rows = rows.filter((o) => new Date(o.expiresAt).getTime() - Date.now() < 5 * 86400000);

  const lat = parseFloat(sp.get("lat")), lng = parseFloat(sp.get("lng"));
  const hasGeo = !isNaN(lat) && !isNaN(lng);
  if (hasGeo) rows.forEach((o) => (o.distanceKm = distanceKm(lat, lng, o.merchant.lat, o.merchant.lng)));

  const sort = sp.get("sort") || "new";
  const pct = (o) => (o.discountType === "PERCENT" ? o.discountValue : o.discountType === "FLAT" ? Math.min(90, o.discountValue / 50) : 50);
  const sorters = {
    new: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    popular: (a, b) => b.claimCount - a.claimCount,
    discount: (a, b) => pct(b) - pct(a),
    expiring: (a, b) => new Date(a.expiresAt) - new Date(b.expiresAt),
    featured: (a, b) => (a.featuredOrder || 99) - (b.featuredOrder || 99),
    nearest: (a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9),
  };
  rows.sort(sorters[sort] || sorters.new);

  const page = Math.max(1, parseInt(sp.get("page") || "1"));
  const limit = Math.min(48, Math.max(1, parseInt(sp.get("limit") || "12")));
  const total = rows.length;
  const paged = rows.slice((page - 1) * limit, page * limit);
  return ok({ offers: paged, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  if (!m) throw new ApiError("Merchant profile not found.", 404);
  if (m.status !== "APPROVED") throw new ApiError("Your business is awaiting admin verification. You can publish offers once verified.", 403);

  const plans = await getSetting("plans", PLAN_DEFAULTS);
  const plan = plans.find((p) => p.code === m.plan) || plans[0];
  const now = new Date();
  const activeRows = await db.select({ id: offers.id }).from(offers).where(
    and(eq(offers.merchantId, m.id), gte(offers.expiresAt, now), or(eq(offers.status, "APPROVED"), eq(offers.status, "PENDING_REVIEW")))
  );
  if (activeRows.length >= plan.offerLimit) {
    throw new ApiError(`Your ${plan.name} plan allows ${plan.offerLimit} active offer${plan.offerLimit > 1 ? "s" : ""}. Upgrade your plan to publish more.`, 403, { code: "PLAN_LIMIT" });
  }

  const data = await validateOfferBody(await readBody(req), m.categoryId);
  const [row] = await db.insert(offers).values({ ...data, merchantId: m.id, cityId: m.cityId, status: "PENDING_REVIEW" }).returning();
  await notify({ audience: "ADMINS", title: "Offer awaiting review", body: `${m.businessName} submitted “${row.title}”.`, type: "OFFER" });
  return ok({ offer: row }, 201);
});