import { db } from "@/db";
import { merchants, categories, cities, areas, offers } from "@/db/schema";
import { and, eq, gte, lte, ilike, or, sql } from "@/db/query";
import { handle, ok } from "@/lib/http";
import { ensureSeeded } from "@/lib/seed";
import { distanceKm } from "@/lib/constants";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  await ensureSeeded();
  const sp = req.nextUrl.searchParams;
  const conds = [eq(merchants.status, "APPROVED")];
  if (sp.get("city")) conds.push(eq(cities.slug, sp.get("city")));
  if (sp.get("category") && sp.get("category") !== "all") conds.push(eq(categories.slug, sp.get("category")));
  const q = (sp.get("q") || "").trim();
  if (q) conds.push(or(ilike(merchants.businessName, `%${q}%`), ilike(merchants.address, `%${q}%`)));

  const rows = await db
    .select({
      id: merchants.id, businessName: merchants.businessName, ownerName: merchants.ownerName,
      logoUrl: merchants.logoUrl, coverUrl: merchants.coverUrl, address: merchants.address,
      description: merchants.description, lat: merchants.lat, lng: merchants.lng,
      verified: merchants.verified, plan: merchants.plan,
      catName: categories.name, catSlug: categories.slug, catIcon: categories.icon,
      areaName: areas.name, cityName: cities.name,
    })
    .from(merchants)
    .innerJoin(categories, eq(merchants.categoryId, categories.id))
    .innerJoin(cities, eq(merchants.cityId, cities.id))
    .leftJoin(areas, eq(merchants.areaId, areas.id))
    .where(and(...conds))
    .limit(200);

  const now = new Date();
  const counts = await db
    .select({ merchantId: offers.merchantId, n: sql`count(*)::int` })
    .from(offers)
    .where(and(eq(offers.status, "APPROVED"), lte(offers.startsAt, now), gte(offers.expiresAt, now)))
    .groupBy(offers.merchantId);
  const byId = Object.fromEntries(counts.map((c) => [c.merchantId, c.n]));

  const lat = parseFloat(sp.get("lat")), lng = parseFloat(sp.get("lng"));
  let list = rows.map((r) => ({
    ...r,
    activeOffers: byId[r.id] || 0,
    category: { name: r.catName, slug: r.catSlug, icon: r.catIcon },
    distanceKm: !isNaN(lat) && !isNaN(lng) ? distanceKm(lat, lng, r.lat, r.lng) : null,
  }));
  if (!isNaN(lat) && !isNaN(lng)) list.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  else list.sort((a, b) => b.activeOffers - a.activeOffers);
  return ok({ merchants: list });
});