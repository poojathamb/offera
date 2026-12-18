// All shops currently operate in India. Calendar days change at midnight IST.
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});

function requireId(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw new TypeError("Invalid visit ID");
}

const ready = new WeakMap();
export function ensureVisitIndexes(db) {
  if (ready.has(db)) return ready.get(db);
  // The leading fields also support merchant counts over a date range.
  const creation = db.collection("shop_visits").createIndex(
    { merchantId: 1, visitDay: 1, customerId: 1 },
    { unique: true, name: "one_visit_per_shop_day_customer" }
  ).catch((error) => {
    ready.delete(db);
    throw error;
  });
  ready.set(db, creation);
  return creation;
}

// Server-only. The detector must verify consent, proximity and dwell time first.
// Derive customerId from the session and merchantId from the viewed shop/offer.
export async function recordEstimatedVisit(db, { customerId, merchantId, viewedAt }, now = new Date()) {
  requireId(customerId);
  requireId(merchantId);
  const age = now - viewedAt;
  if (!(viewedAt instanceof Date) || !Number.isFinite(age) || age < 5 * 60_000 || age > 24 * 60 * 60_000) {
    return false;
  }
  await ensureVisitIndexes(db);
  const key = { merchantId, visitDay: calendar.format(now), customerId };
  const result = await db.collection("shop_visits").updateOne(key, {
    $setOnInsert: { viewedAt, visitedAt: now, status: "ESTIMATED_VISIT" },
  }, { upsert: true });
  return result.upsertedCount === 1;
}

// Count inclusive local calendar days. One returning customer can count on multiple days.
export function countEstimatedVisits(db, merchantId, from = new Date(), through = from) {
  requireId(merchantId);
  return db.collection("shop_visits").countDocuments({
    merchantId,
    visitDay: { $gte: calendar.format(from), $lte: calendar.format(through) },
    status: "ESTIMATED_VISIT",
  });
}

// Return counts only. Customer identifiers stay inside MongoDB.
export async function visitReport(db, merchantId, now = new Date()) {
  requireId(merchantId);
  const today = calendar.format(now);
  const [result] = await db.collection("shop_visits").aggregate([
    { $match: { merchantId, status: "ESTIMATED_VISIT" } },
    { $facet: {
      days: [
        { $group: { _id: "$visitDay", visits: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $project: { _id: 0, day: "$_id", visits: 1 } },
      ],
      customers: [{ $group: { _id: "$customerId" } }, { $count: "total" }],
    } },
  ]).toArray();
  const days = result.days;
  const sumFrom = start => days.reduce((n, row) => n + (row.day >= start && row.day <= today ? row.visits : 0), 0);
  return {
    days, today: sumFrom(today), month: sumFrom(today.slice(0, 7) + "-01"),
    total: days.reduce((sum, row) => sum + row.visits, 0),
    unique: result.customers[0]?.total ?? 0,
  };
}
