import { db, getMongoDb } from "@/db";
import { countEstimatedVisits } from "@/lib/shop-visits.mjs";
import { claims, offers, merchants, categories, cities, subscriptions } from "@/db/schema";
import { and, eq, gte, desc, sql } from "@/db/query";
import { handle, ok, ApiError, requireAuth, getSetting } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export const runtime = "nodejs";

function daySeries(rows, dateField, days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86400000);
    const key = day.toDateString();
    out.push({
      label: day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      value: rows.filter((r) => new Date(r[dateField]).toDateString() === key).length,
    });
  }
  return out;
}

export const GET = handle(async (req, ctx) => {
  await ensureSeeded();
  const { scope } = await ctx.params;
  const session = await getSession(req);
  const since = new Date(Date.now() - 14 * 86400000);

  if (scope === "merchant") {
    requireAuth(session, ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant not found.", 404);
    const myClaims = await db.select().from(claims).where(eq(claims.merchantId, m.id));
    const recent = myClaims.filter((c) => new Date(c.claimedAt) >= since);
    const myOffers = await db.select().from(offers).where(eq(offers.merchantId, m.id)).orderBy(desc(offers.claimCount));
    const series = daySeries(recent, "claimedAt").map((d, i) => ({
      ...d,
      redeemed: daySeries(recent.filter((c) => c.status === "REDEEMED"), "claimedAt")[i].value,
    }));
    return ok({
      series,
      totals: {
        estimatedVisitsToday: await countEstimatedVisits(await getMongoDb(), m.id),
        claims: myClaims.length,
        redeemed: myClaims.filter((c) => c.status === "REDEEMED").length,
        pending: myClaims.filter((c) => c.status === "PENDING").length,
        views: myOffers.reduce((s, o) => s + o.viewCount, 0),
      },
      topOffers: myOffers.slice(0, 5).map((o) => ({ title: o.title, claims: o.claimCount, views: o.viewCount })),
      statusDist: ["PENDING", "REDEEMED", "REJECTED", "EXPIRED"].map((s) => ({ name: s, value: myClaims.filter((c) => c.status === s).length })),
    });
  }

  if (scope === "admin") {
    requireAuth(session, ["ADMIN"]);
    const allClaims = await db.select({ claimedAt: claims.claimedAt, status: claims.status, merchantId: claims.merchantId }).from(claims);
    const allOffers = await db.select({ createdAt: offers.createdAt, categoryId: offers.categoryId, cityId: offers.cityId }).from(offers);
    const recentClaims = allClaims.filter((c) => new Date(c.claimedAt) >= since);
    const recentOffers = allOffers.filter((o) => new Date(o.createdAt) >= since);
    const redeemedSeries = daySeries(recentClaims.filter((c) => c.status === "REDEEMED"), "claimedAt");
    const series = daySeries(recentClaims, "claimedAt").map((d, i) => ({ ...d, redeemed: redeemedSeries[i].value, offers: daySeries(recentOffers, "createdAt")[i].value }));

    const cats = await db.select().from(categories);
    const categoryDist = cats
      .map((c) => ({ name: c.name, value: allOffers.filter((o) => o.categoryId === c.id).length }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const ms = await db.select({ id: merchants.id, name: merchants.businessName }).from(merchants);
    const topMerchants = ms
      .map((m) => ({ name: m.name, claims: allClaims.filter((c) => c.merchantId === m.id).length }))
      .sort((a, b) => b.claims - a.claims)
      .slice(0, 6);

    const cs = await db.select().from(cities);
    const cityDist = cs.map((c) => ({ name: c.name, value: allOffers.filter((o) => o.cityId === c.id).length })).filter((c) => c.value > 0);

    const activeSubs = await db.select().from(subscriptions).where(eq(subscriptions.status, "ACTIVE"));
    const paymentsEnabled = await getSetting("paymentsEnabled", false);
    return ok({ series, categoryDist, topMerchants, cityDist, mrr: activeSubs.reduce((s, x) => s + x.price, 0), paymentsEnabled });
  }

  throw new ApiError("Not found", 404);
});