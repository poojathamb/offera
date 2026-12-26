import { matchingCategoryIds } from "./category-dedupe.mjs";

export async function offerPage(db, params, projection) {
  const page = Math.max(1, Math.min(1e9, parseInt(params.get("page"), 10) || 1));
  const limit = Math.max(1, Math.min(48, parseInt(params.get("limit") ?? "12", 10) || 1));
  const now = new Date();
  const match = { status: "APPROVED", startsAt: { $lte: now }, expiresAt: { $gte: now } };
  if (params.get("expiring") === "1") match.expiresAt.$lt = new Date(now.getTime() + 5 * 86400000);
  if (params.get("dtype")) match.discountType = params.get("dtype");
  if (params.get("featured") === "1") {
    match.featured = true;
    match.$or = [{ featuredUntil: null }, { featuredUntil: { $gt: now } }];
  }
  const category = params.get("category");
  if (category && category !== "all") {
    const categories = await db.collection("categories").find({}, { projection: { id: 1, name: 1, slug: 1 } }).toArray();
    match.categoryId = { $in: matchingCategoryIds(categories, category) };
  }

  const pipeline = [{ $match: match }];
  for (const [from, localField] of [["cities", "cityId"], ["merchants", "merchantId"], ["categories", "categoryId"]]) {
    pipeline.push({ $lookup: { from, localField, foreignField: "id", as: from } }, { $unwind: "$" + from });
    if (from === "cities" && params.get("city")) pipeline.push({ $match: { "cities.slug": params.get("city") } });
    if (from === "merchants") pipeline.push({ $match: { "merchants.status": "APPROVED" } });
  }
  const search = params.get("q")?.trim();
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const fields = ["title", "merchants.businessName", "categories.name", "merchants.address"];
    pipeline.push({ $match: { $or: fields.map(field => ({ [field]: pattern })) } });
  }

  const sort = params.get("sort");
  const lat = parseFloat(params.get("lat")), lng = parseFloat(params.get("lng"));
  let order = { createdAt: -1 };
  if (sort === "popular") order = { claimCount: -1 };
  if (sort === "expiring") order = { expiresAt: 1 };
  if (sort === "featured") {
    pipeline.push({ $set: { rank: { $cond: ["$featuredOrder", "$featuredOrder", 99] } } });
    order = { rank: 1 };
  }
  if (sort === "discount") {
    pipeline.push({ $set: { rank: { $switch: { branches: [
      { case: { $eq: ["$discountType", "PERCENT"] }, then: "$discountValue" },
      { case: { $eq: ["$discountType", "FLAT"] }, then: { $min: [90, { $divide: ["$discountValue", 50] }] } },
    ], default: 50 } } } });
    order = { rank: -1 };
  }
  if (sort === "nearest" && Number.isFinite(lat) && Number.isFinite(lng)) {
    // Larger cosine of the central angle means a shorter distance. Missing coordinates sort last.
    const radians = Math.PI / 180;
    const latitude = { $degreesToRadians: "$merchants.lat" };
    const delta = { $degreesToRadians: { $subtract: ["$merchants.lng", lng] } };
    pipeline.push({ $set: { rank: { $add: [
      { $multiply: [Math.sin(lat * radians), { $sin: latitude }] },
      { $multiply: [Math.cos(lat * radians), { $cos: latitude }, { $cos: delta }] },
    ] } } });
    order = { rank: -1 };
  }
  // A unique tie-breaker keeps equal scores in the same order between pages.
  pipeline.push({ $facet: {
    count: [{ $count: "total" }],
    rows: [{ $sort: { ...order, _id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit }, { $project: { ...projection, _id: 0 } }],
  } });
  const [{ count, rows }] = await db.collection("offers").aggregate(pipeline).toArray();
  const total = count[0]?.total ?? 0;
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
