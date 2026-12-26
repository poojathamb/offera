import { inSchedule, nextScheduledAt } from "./offer-schedule.mjs";
const providers = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
export function validSubscription(s) {
  try {
    if (typeof s?.endpoint !== "string" || s.endpoint.length > 2048) return false;
    const url = new URL(s.endpoint);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      providers.has(url.hostname) && url.pathname.length > 1 &&
      typeof s.keys.auth === "string" && /^[A-Za-z0-9_-]{22}$/.test(s.keys.auth) &&
      typeof s.keys.p256dh === "string" && /^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh);
  } catch { return false; }
}

const batch = 20;
export async function deliverBatch(db, send, now = new Date()) {
  const offers = db.collection("offers");
  const lease = crypto.randomUUID();
  const offer = await offers.findOneAndUpdate(
    { pushDue: { $lte: now } },
    { $set: { pushLease: lease, pushDue: new Date(now.getTime() + 180000) } },
    { sort: { pushDue: 1 }, returnDocument: "after" }
  );
  if (!offer) return { idle: true };
  const key = { _id: offer._id, pushLease: lease };
  let sent = 0, failed = 0;
  const finish = async () => {
    await offers.updateOne(key, { $unset: { pushDue: "", pushLease: "", pushCursor: "", pushRetries: "" } });
    return { sent, failed, done: true };
  };
  if (offer.status !== "APPROVED" || offer.expiresAt <= now || offer.startsAt > now) return finish();
  if (!inSchedule(offer, now)) {
    const next = nextScheduledAt(offer, now);
    if (!next) return finish();
    await offers.updateOne(key, { $set: { pushDue: next }, $unset: { pushLease: "" } });
    return { sent, failed, done: false };
  }
  const shop = await db.collection("merchants").findOne({ id: offer.merchantId, status: "APPROVED" });
  if (!shop) return finish();
  const filter = { stores: { $elemMatch: { id: shop.id, since: { $lte: offer.alertAt } } } };
  // One indexed page per lease, with no per-recipient notification documents.
  const followers = await db.collection("store_follows").find({
    ...filter, pushUntil: { $gt: now }, _id: { $gt: offer.pushCursor || 0 },
  }, { projection: { _id: 1 } }).sort({ _id: 1 }).limit(batch).toArray();
  if (!followers.length) return finish();
  const devices = db.collection("store_devices");
  const targets = await devices.aggregate([
    { $match: { customerId: { $in: followers.map(f => f._id) }, registeredAt: { $lte: offer.alertAt },
      expiresAt: { $gt: now }, processed: { $ne: offer.id } } },
    { $lookup: { from: "sessions", localField: "sessionIdHash", foreignField: "sessionIdHash", as: "session" } },
    { $unwind: "$session" },
    { $match: { "session.role": "CUSTOMER", "session.revokedAt": null, "session.expiresAt": { $gt: now },
      "session.lastActivity": { $gt: new Date(now.getTime() - (Number(process.env.SESSION_IDLE_TIMEOUT_SECONDS) || 1800) * 1000) },
      $expr: { $eq: ["$session.userId", "$customerId"] } } },
    { $lookup: { from: "customers", localField: "customerId", foreignField: "id", as: "user" } },
    { $unwind: "$user" },
    { $match: { "user.active": true, "user.status": { $ne: "SUSPENDED" },
      $expr: { $eq: [{ $ifNull: ["$user.sessionVersion", 0] }, "$session.sessionVersion"] } } },
    { $project: { subscription: 1, sessionIdHash: 1 } },
    { $limit: batch + 1 },
  ]).toArray();
  const payload = JSON.stringify({ title: shop.businessName, body: offer.title, offerId: offer.id });
  for (let i = 0; i < Math.min(batch, targets.length); i += 4) {
    await Promise.all(targets.slice(i, i + 4).map(async device => {
      const match = { _id: device._id, sessionIdHash: device.sessionIdHash };
      if (!validSubscription(device.subscription)) {
        await devices.deleteOne(match);
        return;
      }
      try {
        await send(device.subscription, payload);
        await devices.updateOne(match, { $push: { processed: { $each: [offer.id], $slice: -100 } } });
        sent++;
      } catch (error) {
        if ([404, 410].includes(error.statusCode)) await devices.deleteOne(match);
        else {
          failed++;
          if ((offer.pushRetries || 0) >= 3) {
            await devices.updateOne(match, { $push: { processed: { $each: [offer.id], $slice: -100 } } });
          }
        }
      }
    }));
  }
  const retry = failed && (offer.pushRetries || 0) < 3;
  if (failed) console.warn(JSON.stringify({ event: "store_push_failure", failed, retry: Boolean(retry) }));
  const moreDevices = targets.length > batch;
  if (!retry && !moreDevices && followers.length < batch) return finish();
  const delay = retry ? 30000 * (2 ** (offer.pushRetries || 0)) : 1000;
  const update = { pushDue: new Date(now.getTime() + delay), pushRetries: retry ? (offer.pushRetries || 0) + 1 : 0 };
  if (!retry && !moreDevices) update.pushCursor = followers.at(-1)._id;
  await offers.updateOne(key, { $set: update, $unset: { pushLease: "" } });
  return { sent, failed, done: false };
}
