// Spherical distance in km for joined offers and shops without a migrated geo index.
export function distanceExpression(lat, lng, y, x) {
  const rad = Math.PI / 180;
  const latitude = { $multiply: [y, rad] };
  const cosine = { $add: [
    { $multiply: [Math.sin(lat * rad), { $sin: latitude }] },
    { $multiply: [Math.cos(lat * rad), { $cos: latitude }, { $cos: { $multiply: [{ $subtract: [x, lng] }, rad] } }] },
  ] };
  return { $cond: [
    { $and: [{ $isNumber: y }, { $isNumber: x }] },
    { $multiply: [6371, { $acos: { $min: [1, { $max: [-1, cosine] }] } }] }, null,
  ] };
}

export function offerOrder(sort, geo) {
  const stages = [];
  if (geo) stages.push({ $set: { distanceKm: distanceExpression(...geo, "$mLat", "$mLng") } });
  const orders = {
    popular: { claimCount: -1 }, expiring: { expiresAt: 1 },
    discount: { score: -1 }, featured: { score: 1 }, nearest: { score: 1 },
  };
  if (sort === "discount") stages.push({ $set: { score: { $switch: {
    branches: [
      { case: { $eq: ["$discountType", "PERCENT"] }, then: "$discountValue" },
      { case: { $eq: ["$discountType", "FLAT"] }, then: { $min: [90, { $divide: ["$discountValue", 50] }] } },
    ], default: 50,
  } } } });
  if (sort === "featured") stages.push({ $set: { score: { $cond: ["$featuredOrder", "$featuredOrder", 99] } } });
  if (sort === "nearest") stages.push({ $set: { score: { $ifNull: ["$distanceKm", 1e9] } } });
  return [stages, { ...(Object.hasOwn(orders, sort) ? orders[sort] : { createdAt: -1 }), id: 1 }];
}
