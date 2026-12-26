export async function retryAfterSeconds(collection, key, limit, windowMs, now = Date.now()) {
  const nowDate = new Date(now);
  const bucket = await collection.findOneAndUpdate({ _id: key }, [
    { $set: {
      count: { $cond: [{ $gt: ["$expiresAt", nowDate] }, { $add: [{ $ifNull: ["$count", 0] }, 1] }, 1] },
      expiresAt: { $cond: [{ $gt: ["$expiresAt", nowDate] }, "$expiresAt", new Date(now + windowMs)] },
    } },
  ], { upsert: true, returnDocument: "after" });
  const count = bucket?.count || 1;
  if (count > limit) {
    return Math.max(1, Math.ceil((new Date(bucket?.expiresAt || now + windowMs).getTime() - now) / 1000));
  }
  return 0;
}
