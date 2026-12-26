import { nextScheduledAt } from "./offer-schedule.mjs";
// Store one bounded list per customer. Publication writes one timestamp regardless of audience size.
export const maxStores = 100;
export const pushReady = () => Boolean(process.env.WEB_PUSH_PUBLIC_KEY && process.env.WEB_PUSH_PRIVATE_KEY && process.env.WEB_PUSH_CONTACT);

export async function installAlertIndexes(db) {
  await db.collection("store_follows").createIndex({ "stores.id": 1, _id: 1, pushUntil: 1 },
    { partialFilterExpression: { pushUntil: { $exists: true } } });
  await db.collection("offers").createIndex({ merchantId: 1, alertAt: -1 }, { partialFilterExpression: { alertAt: { $exists: true } } });
  await db.collection("offers").createIndex({ pushDue: 1 }, { sparse: true });
  await db.collection("store_devices").createIndex({ customerId: 1, registeredAt: 1 });
  await db.collection("store_devices").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
}

export async function changeFollow(db, uid, id, follow) {
  const list = db.collection("store_follows");
  if (!follow) {
    await list.updateOne({ _id: uid }, { $pull: { stores: { id } } });
    return false;
  }
  const row = await list.findOneAndUpdate({ _id: uid }, [
    { $set: { stores: { $ifNull: ["$stores", []] } } },
    { $set: { stores: { $cond: [
      { $or: [{ $in: [id, "$stores.id"] }, { $gte: [{ $size: "$stores" }, maxStores] }] },
      "$stores", { $concatArrays: ["$stores", [{ id, since: "$$NOW" }]] },
    ] } } },
  ], { upsert: true, returnDocument: "after" });
  return row.stores.some(s => s.id === id);
}

export async function storeFeed(db, uid, now = new Date()) {
  const row = await db.collection("store_follows").findOne({ _id: uid });
  if (!row?.stores?.length) return [];
  return db.collection("offers").aggregate([
    { $match: {
      status: "APPROVED", startsAt: { $lte: now }, expiresAt: { $gt: now },
      alertAt: { $lte: now },
      $or: row.stores.map(s => ({ merchantId: s.id, alertAt: { $gte: s.since } })),
    } },
    { $sort: { alertAt: -1, id: -1 } },
    { $lookup: { from: "merchants", localField: "merchantId", foreignField: "id", as: "shop" } },
    { $unwind: "$shop" }, { $match: { "shop.status": "APPROVED" } }, { $limit: 30 },
    { $project: {
      _id: 0, id: { $concat: ["store-", { $toString: "$id" }] }, offerId: "$id",
      title: "$shop.businessName", body: "$title", type: { $literal: "OFFER" }, createdAt: "$alertAt",
    } },
  ]).toArray();
}

// Only the first review approval schedules an alert. Pausing, featuring and resuming cannot resend it.
export async function publish(db, offer, update) {
  const alertAt = nextScheduledAt(offer, update.updatedAt);
  if (!alertAt) {
    const result = await db.collection("offers").updateOne(
      { id: offer.id, status: offer.status, updatedAt: offer.updatedAt ?? null }, { $set: update });
    return result.matchedCount === 1;
  }
  const push = pushReady() ? { pushDue: alertAt } : {};
  const result = await db.collection("offers").updateOne(
    { id: offer.id, status: offer.status, updatedAt: offer.updatedAt ?? null },
    { $set: { ...update, ...(offer.status === "PENDING_REVIEW" && !offer.alertAt ? { alertAt, ...push } : {}) } }
  );
  return result.matchedCount === 1;
}
