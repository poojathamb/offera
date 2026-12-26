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
import { validateOfferBody } from "@/lib/offer-validate";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  await ensureSeeded();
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
    return ok({ offers: rows.map((r) => shapeOffer(r, areasById[r.mAreaId])) });
  }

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