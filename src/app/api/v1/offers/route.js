<<<<<<< HEAD
import { matchingCategoryIds } from "@/lib/category-dedupe.mjs";
import { activeSchedule } from "@/lib/active-schedule";
import { db } from "@/db";
import { offers, merchants, categories, cities, areas } from "@/db/schema";
import { and, eq, lte, gte, gt, lt, isNull, inArray, ilike, or, desc, asc } from "@/db/query";
import { referenceRows, handle, ok, readBody, ApiError, requireAuth, notify, getSetting } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { offerQuery, shapeOffer } from "@/lib/queries";
import { offerOrder } from "@/lib/discovery";
import { PLAN_DEFAULTS } from "@/lib/constants";
=======
import { cachedOffers } from "@/lib/offer-cache.mjs";
import { offerPage } from "@/lib/offer-page.mjs";
import { db, getMongoDb } from "@/db";
import { offers } from "@/db/schema";
import { and, eq, gte, or, desc } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, notify, getSetting } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { offerQuery, offerProjection, shapeOffer, areaMap } from "@/lib/queries";
import { distanceKm, PLAN_DEFAULTS } from "@/lib/constants";
>>>>>>> origin/main
import { validateOfferBody } from "@/lib/offer-validate";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;

  if (sp.get("mine") === "1") {
    const session = requireAuth(await getSession(req), ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant profile not found.", 404);
    const conds = [eq(offers.merchantId, m.id)];
    const st = sp.get("status");
    if (st && st !== "ALL") conds.push(eq(offers.status, st));
    const areasById = await areaMap();
    const rows = await offerQuery().where(and(...conds)).orderBy(desc(offers.createdAt));
    return ok({ offers: rows.map((r) => shapeOffer(r)) });
  }

<<<<<<< HEAD
  const now = new Date();
  const conds = [
    eq(offers.status, "APPROVED"),
    eq(merchants.status, "APPROVED"),
    lte(offers.startsAt, now),
    gte(offers.expiresAt, now),
    activeSchedule(now),
  ];
  // Resolve the small reference lists once. Only the merchant affects eligibility per offer.
  const [cityRows, categoryRows] = await Promise.all([
    referenceRows("cities", () => db.select().from(cities).orderBy(asc(cities.sortOrder))),
    referenceRows("categories", () => db.select().from(categories).orderBy(asc(categories.sortOrder))),
  ]);
  const city = sp.get("city"), cat = sp.get("category");
  const byCity = new Map(cityRows.filter(c => !city || c.slug === city).map(c => [c.id, c]));
  const byCategory = new Map(categoryRows.map(c => [c.id, c]));
  const categoryIds = cat && cat !== "all" ? matchingCategoryIds(categoryRows, cat) : [...byCategory.keys()];
  conds.push(inArray(offers.cityId, [...byCity.keys()]), inArray(offers.categoryId, categoryIds));
  const q = (sp.get("q") || "").trim();
  if (q) {
    const like = "%"+q+"%";
    const matches = categoryRows.filter(c => c.name.toLowerCase().includes(q.toLowerCase()));
    conds.push(or(ilike(offers.title, like), ilike(merchants.businessName, like),
      inArray(offers.categoryId, matches.map(c => c.id)), ilike(merchants.address, like)));
  }
  if (sp.get("featured") === "1") conds.push(eq(offers.featured, true));
  const dtype = sp.get("dtype");
  if (dtype) conds.push(eq(offers.discountType, dtype));

  if (sp.get("featured") === "1") conds.push(or(isNull(offers.featuredUntil), gt(offers.featuredUntil, now)));
  if (sp.get("expiring") === "1") conds.push(lt(offers.expiresAt, new Date(now.getTime() + 5 * 86400000)));
  const geo = sp.get("lat") ? [Number(sp.get("lat")), Number(sp.get("lng"))] : null;
  const page = Number(sp.get("page") || 1);
  const limit = Math.min(48, Number(sp.get("limit") || 12));
  const [prepare, order] = offerOrder(sp.get("sort"), geo);
  const { rows, total } = await offerQuery({ discovery: true }).where(and(...conds)).page(page, limit, prepare, order);
  const areaIds = [...new Set(rows.map(r => r.mAreaId).filter(id => id != null))];
  const names = areaIds.length ? await db.select({ id: areas.id, name: areas.name }).from(areas).where(inArray(areas.id, areaIds)) : [];
  const byArea = new Map(names.map(a => [a.id, a.name]));
  const paged = rows.map(r => {
    const city = byCity.get(r.cityId), category = byCategory.get(r.catId);
    const offer = shapeOffer({ ...r, cityName: city.name, citySlug: city.slug, areaName: byArea.get(r.mAreaId),
      catName: category.name, catSlug: category.slug, catIcon: category.icon });
    return geo ? { ...offer, distanceKm: r.distanceKm } : offer;
  });
  return ok({ offers: paged, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
=======
  const page = await cachedOffers(sp, async () => {
    const [{ rows, ...pagination }, areas] = await Promise.all([
      offerPage(await getMongoDb(), sp, offerProjection), areaMap(),
    ]);
    return { ...pagination, offers: rows.map(r => shapeOffer(r, areas[r.mAreaId])) };
  });
  const lat = parseFloat(sp.get("lat")), lng = parseFloat(sp.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return ok(page);
  return ok({ ...page, offers: page.offers.map(item => ({
    ...item, distanceKm: distanceKm(lat, lng, item.merchant.lat, item.merchant.lng),
  })) });
>>>>>>> origin/main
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
  ).limit(Math.max(1, Number(plan.offerLimit) || 1));
  if (activeRows.length >= plan.offerLimit) {
    throw new ApiError(`Your ${plan.name} plan allows ${plan.offerLimit} active offer${plan.offerLimit > 1 ? "s" : ""}. Upgrade your plan to publish more.`, 403, { code: "PLAN_LIMIT" });
  }

  const data = await validateOfferBody(await readBody(req), m.categoryId);
  const [row] = await db.insert(offers).values({ ...data, merchantId: m.id, cityId: m.cityId, status: "PENDING_REVIEW" }).returning();
  await notify({ audience: "ADMINS", title: "Offer awaiting review", body: `${m.businessName} submitted “${row.title}”.`, type: "OFFER" });
  return ok({ offer: row }, 201);
});