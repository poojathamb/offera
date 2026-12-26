import { getMongoDb } from "@/db";
import { createHash } from "node:crypto";
import { customerDeviceSession, getSession } from "@/lib/auth";
import { ApiError, handle, ok, rateLimit, readBody, requireAuth } from "@/lib/http";
import { pushReady } from "@/lib/store-alerts.mjs";
import { validSubscription } from "@/lib/store-worker.mjs";

export const PUT = handle(async req => {
  const { uid } = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit("store-device:" + uid, 10, 60000);
  const { subscription, enabled } = await readBody(req);
  if (!validSubscription(subscription) || typeof enabled !== "boolean") throw new ApiError("Invalid device.");
  const { endpoint, keys: { auth, p256dh } } = subscription;
  const _id = createHash("sha256").update(endpoint).digest("hex");
  const db = await getMongoDb();
  const devices = db.collection("store_devices");
  if (!enabled) {
    await devices.deleteOne({ _id, customerId: uid });
    return ok({ enabled: false });
  }
  if (!pushReady()) throw new ApiError("Device alerts unavailable.", 503);
  const session = await customerDeviceSession(req);
  if (!session) throw new ApiError("Please sign in.", 401);
  // Skip customers who have never registered a device when scanning a large audience.
  await db.collection("store_follows").updateOne({ _id: uid },
    { $max: { pushUntil: session.expiresAt }, $setOnInsert: { stores: [] } }, { upsert: true });
  await devices.updateOne({ _id }, { $set: {
    customerId: uid, ...session, registeredAt: new Date(), subscription: { endpoint, keys: { auth, p256dh } },
  } }, { upsert: true });
  return ok({ enabled: true });
});

export const DELETE = handle(async req => {
  const { uid } = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  const session = await customerDeviceSession(req);
  await (await getMongoDb()).collection("store_devices").deleteMany({ customerId: uid, sessionIdHash: session.sessionIdHash });
  return ok({ enabled: false });
});
