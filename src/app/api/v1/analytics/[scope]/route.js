import { getMongoDb } from "@/db";
import { countEstimatedVisits } from "@/lib/shop-visits.mjs";
import { handle, ok, ApiError, requireAuth, getSetting } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";

export const runtime = "nodejs";

async function seriesFor(raw, match, includeOffers = false) {
  const now = Date.now();
  const since = new Date(now - 14 * 86400000);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const daily = (name, field) => raw.collection(name).aggregate([
    { $match: { ...match, [field]: { $gte: since } } },
    { $group: {
      _id: { $dateToString: { date: "$" + field, format: "%Y-%m-%d", timezone } },
      value: { $sum: 1 }, redeemed: { $sum: { $cond: [{ $eq: ["$status", "REDEEMED"] }, 1, 0] } },
    } },
  ]).toArray();
  const [claims, offers] = await Promise.all([daily("claims", "claimedAt"), includeOffers ? daily("offers", "createdAt") : []]);
  return Array.from({ length: 14 }, (_, i) => {
    const day = new Date(now - (13 - i) * 86400000);
    const key = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    const entry = claims.find(c => c._id === key);
    return {
      label: day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      value: entry?.value ?? 0, redeemed: entry?.redeemed ?? 0,
      ...(includeOffers ? { offers: offers.find(o => o._id === key)?.value ?? 0 } : {}),
    };
  });
}

export const GET = handle(async (req, ctx) => {
  const { scope } = await ctx.params;
  const session = await getSession(req);


  if (scope === "merchant") {
    requireAuth(session, ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant not found.", 404);
    const raw = await getMongoDb();
    const match = { merchantId: m.id };
    const [series, counts, views, topOffers, estimatedVisitsToday] = await Promise.all([
      seriesFor(raw, match),
      raw.collection("claims").aggregate([{ $match: match }, { $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
      raw.collection("offers").aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: "$viewCount" } } }]).next(),
      raw.collection("offers").aggregate([
        { $match: match }, { $sort: { claimCount: -1, id: 1 } }, { $limit: 5 },
        { $project: { _id: 0, title: 1, claims: "$claimCount", views: "$viewCount" } },
      ]).toArray(),
      countEstimatedVisits(raw, m.id),
    ]);
    const count = status => counts.find(c => c._id === status)?.n ?? 0;
    return ok({
      series, topOffers,
      totals: {
        estimatedVisitsToday, claims: counts.reduce((sum, c) => sum + c.n, 0),
        redeemed: count("REDEEMED"), pending: count("PENDING"), views: views?.n ?? 0,
      },
      statusDist: ["PENDING", "REDEEMED", "REJECTED", "EXPIRED"].map(name => ({ name, value: count(name) })),
    });
  }

  if (scope === "admin") {
    requireAuth(session, ["ADMIN"]);
    const raw = await getMongoDb();
    const distribution = (field, from, extra = []) => raw.collection("offers").aggregate([
      { $group: { _id: "$" + field, value: { $sum: 1 } } },
      { $lookup: { from, localField: "_id", foreignField: "id", as: "label" } },
      { $unwind: "$label" }, { $sort: { value: -1, _id: 1 } }, ...extra,
      { $project: { _id: 0, name: "$label.name", value: 1 } },
    ]).toArray();
    const [series, categoryDist, cityDist, topMerchants, revenue, paymentsEnabled] = await Promise.all([
      seriesFor(raw, {}, true),
      distribution("categoryId", "categories", [{ $limit: 8 }]), distribution("cityId", "cities"),
      raw.collection("merchants").aggregate([
        { $lookup: { from: "claims", localField: "id", foreignField: "merchantId", pipeline: [{ $count: "n" }], as: "counts" } },
        { $set: { claims: { $ifNull: [{ $first: "$counts.n" }, 0] } } },
        { $sort: { claims: -1, id: 1 } }, { $limit: 6 },
        { $project: { _id: 0, name: "$businessName", claims: 1 } },
      ]).toArray(),
      raw.collection("subscriptions").aggregate([
        { $match: { status: "ACTIVE" } }, { $group: { _id: null, total: { $sum: "$price" } } },
      ]).next(),
      getSetting("paymentsEnabled", false),
    ]);
    return ok({ series, categoryDist, topMerchants, cityDist, mrr: revenue?.total ?? 0, paymentsEnabled });
  }

  throw new ApiError("Not found", 404);
});
