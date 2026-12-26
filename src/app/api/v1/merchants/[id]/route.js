import { profileChanges } from "@/lib/merchant-profile";
import { visitProof } from "@/lib/visit-proof";
import { activeSchedule } from "@/lib/active-schedule";
import { db, getMongoDb } from "@/db";
import { merchants, categories, cities, areas, offers } from "@/db/schema";
import { and, eq, gte, lte } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { offerQuery, shapeOffer } from "@/lib/queries";

export const runtime = "nodejs";

async function fullMerchant(m) {
  const [row] = await db
    .select({
      id: merchants.id, businessName: merchants.businessName, ownerName: merchants.ownerName,
      phone: merchants.phone, email: merchants.email, address: merchants.address, description: merchants.description,
      logoUrl: merchants.logoUrl, coverUrl: merchants.coverUrl, propertyPhotos: merchants.propertyPhotos, lat: merchants.lat, lng: merchants.lng,
      status: merchants.status, verified: merchants.verified, plan: merchants.plan, createdAt: merchants.createdAt,
      categoryId: merchants.categoryId, cityId: merchants.cityId, areaId: merchants.areaId,
      catName: categories.name, catSlug: categories.slug, catIcon: categories.icon,
      cityName: cities.name, citySlug: cities.slug, areaName: areas.name,
    })
    .from(merchants)
    .innerJoin(categories, eq(merchants.categoryId, categories.id))
    .innerJoin(cities, eq(merchants.cityId, cities.id))
    .leftJoin(areas, eq(merchants.areaId, areas.id))
    .where(eq(merchants.id, m.id));
  return row;
}

export const GET = handle(async (req, ctx) => {
  const { id } = await ctx.params;

  if (id === "me") {
    const session = requireAuth(await getSession(req), ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant profile not found.", 404);
    const now = new Date();
    const myOffers = await db.select({ status: offers.status, expiresAt: offers.expiresAt }).from(offers).where(eq(offers.merchantId, m.id));
    const stats = {
      totalOffers: myOffers.length,
      activeOffers: myOffers.filter((o) => o.status === "APPROVED" && new Date(o.expiresAt) >= now).length,
      pendingOffers: myOffers.filter((o) => o.status === "PENDING_REVIEW").length,
      expiredOffers: myOffers.filter((o) => new Date(o.expiresAt) < now).length,
    };
    return ok({ merchant: await fullMerchant(m), stats });
  }

  const [m] = await db.select().from(merchants).where(eq(merchants.id, Number(id)));
  if (!m || m.status !== "APPROVED") throw new ApiError("Business not found.", 404);
  const now = new Date();
  const rows = await offerQuery().where(
    and(eq(offers.merchantId, m.id), eq(offers.status, "APPROVED"), lte(offers.startsAt, now), gte(offers.expiresAt, now), activeSchedule(now))
  );
  const customer = await getSession(req, ["CUSTOMER"]);
  const following = customer && await (await getMongoDb()).collection("store_follows")
    .findOne({ _id: customer.uid, "stores.id": m.id }, { projection: { _id: 1 } });
  return ok({ following: Boolean(following), visit: await visitProof(customer, m.id), merchant: await fullMerchant(m), offers: rows.map((r) => shapeOffer(r)) });
});

export const PATCH = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  if (id !== "me") throw new ApiError("Not found", 404);
  const session = requireAuth(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  if (!m) throw new ApiError("Merchant profile not found.", 404);
  const b = await readBody(req);
  const update = await profileChanges(b, m);
  const [row] = await db.update(merchants).set(update).where(eq(merchants.id, m.id)).returning();
  return ok({ merchant: row });
});