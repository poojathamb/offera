import { getMongoDb } from "@/db";
import { customerDeviceSession, getSession } from "@/lib/auth";
import { handle, ok, readBody, ApiError, rateLimit, requireAuth } from "@/lib/http";
import { changeFollow, maxStores, pushReady } from "@/lib/store-alerts.mjs";

export const GET = handle(async req => {
  const { uid } = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  const db = await getMongoDb();
  const row = await db.collection("store_follows").findOne({ _id: uid });
  const ids = row?.stores?.map(s => s.id) || [];
  const stores = ids.length ? await db.collection("merchants").find(
    { id: { $in: ids }, status: "APPROVED" }, { projection: { _id: 0, id: 1, businessName: 1 } }
  ).toArray() : [];
  const names = new Map(stores.map(s => [s.id, s.businessName]));
  const session = pushReady() && await customerDeviceSession(req);
  const registered = session && await db.collection("store_devices").findOne(
    { customerId: uid, sessionIdHash: session.sessionIdHash }, { projection: { _id: 1 } }
  );
  return Response.json({
    enabled: Boolean(registered),
    stores: ids.map(id => ({ id, businessName: names.get(id) || null })),
    publicKey: pushReady() ? process.env.WEB_PUSH_PUBLIC_KEY : null,
  }, { headers: { "Cache-Control": "private, no-store" } });
});

export const PUT = handle(async req => {
  const { uid } = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit("follow:" + uid, 30, 60000);
  const { merchantId, following } = await readBody(req);
  if (!Number.isSafeInteger(merchantId) || merchantId < 1 || typeof following !== "boolean") throw new ApiError("Invalid follow request.");
  const db = await getMongoDb();
  if (following && !await db.collection("merchants").findOne({ id: merchantId, status: "APPROVED" }, { projection: { _id: 1 } })) {
    throw new ApiError("Store unavailable.", 404);
  }
  const active = await changeFollow(db, uid, merchantId, following);
  if (following && !active) throw new ApiError("You can follow up to " + maxStores + " stores.", 409);
  return ok({ following: active });
});
