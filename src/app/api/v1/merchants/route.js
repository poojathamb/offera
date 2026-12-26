import { db } from "@/db";
import { merchants, categories, cities, areas } from "@/db/schema";
import { and, eq, inArray, ilike, or } from "@/db/query";
import { handle, ok } from "@/lib/http";
import { distanceExpression } from "@/lib/discovery";
import { getMongoDb } from "@/db/query";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  const conds = [eq(merchants.status, "APPROVED")];
  if (sp.get("city")) {
    const ids = await db.select({ id: cities.id }).from(cities).where(eq(cities.slug, sp.get("city")));
    conds.push(inArray(merchants.cityId, ids.map(c => c.id)));
  }
  if (sp.get("category") && sp.get("category") !== "all") conds.push(eq(categories.slug, sp.get("category")));
  const q = (sp.get("q") || "").trim();
  if (q) conds.push(or(ilike(merchants.businessName, `%${q}%`), ilike(merchants.address, `%${q}%`)));

  const query = db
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
    .where(and(...conds));

  const page = Number(sp.get("page") || 1);
  const limit = Math.min(200, Number(sp.get("limit") || 200));
  const now = new Date();
  const geo = Boolean(sp.get("lat"));
  const lat = Number(sp.get("lat")), lng = Number(sp.get("lng"));
  const prepare = [];
  let geoNear;
  if (geo && process.env.MERCHANT_GEO_INDEX === "true") {
    const missing = await (await getMongoDb()).collection("merchants").findOne(
      { status: "APPROVED", geoPoint: null }, { projection: { _id: 1 } }
    );
    if (!missing) geoNear = {
      near: { type: "Point", coordinates: [lng, lat] }, key: "geoPoint",
      spherical: true,
    };
  }
  const counts = [
    { $lookup: {
      from: "offers", localField: "id", foreignField: "merchantId", as: "counts",
      pipeline: [{ $match: { status: "APPROVED", startsAt: { $lte: now }, expiresAt: { $gte: now } } }, { $count: "n" }],
    } },
    { $set: { activeOffers: { $ifNull: [{ $first: "$counts.n" }, 0] } } },
    { $unset: "counts" },
  ];
  if (!geoNear) prepare.push({ $set: { distanceKm: geo ? distanceExpression(lat, lng, "$lat", "$lng") : null } });
  if (geo) prepare.push({ $set: { rank: { $ifNull: ["$distanceKm", 1e9] } } });
  else prepare.push(...counts);
  const order = geo ? { rank: 1, id: 1 } : { activeOffers: -1, id: 1 };
  // Distance ordering needs offer counts for only the visible page.
  const { rows, total } = await query.page(page, limit, prepare, order, geoNear, geo ? counts : []);
  const list = rows.map(({ rank: _rank, ...r }) => ({
    ...r, category: { name: r.catName, slug: r.catSlug, icon: r.catIcon },
  }));
  return ok({ merchants: list, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});
