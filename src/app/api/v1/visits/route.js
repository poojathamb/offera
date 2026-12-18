import { getMongoDb } from "@/db";
import { getSession } from "@/lib/auth";
import { ApiError, handle, ok, rateLimit, readBody, requireAuth } from "@/lib/http";
import { readVisitProof, visitProof } from "@/lib/visit-proof";
import { nearbyShop, advanceVisit } from "@/lib/visit-detection.mjs";
import { recordEstimatedVisit } from "@/lib/shop-visits.mjs";

export const POST = handle(async req => {
  const session = requireAuth(await getSession(req, ["CUSTOMER"], { refresh: false }), ["CUSTOMER"]);
  await rateLimit("visit:" + session.uid, 12, 60000);
  const body = await readBody(req);
  const proof = await readVisitProof(body?.token, session.uid);
  if (!proof) throw new ApiError("Reopen the shop to refresh visit sharing.", 400);
  const db = await getMongoDb();
  const shop = await db.collection("merchants").findOne(
    { id: proof.merchantId, status: "APPROVED" }, { projection: { lat: 1, lng: 1 } }
  );
  const now = Date.now();
  if (!shop || !nearbyShop([shop], body, now)) return ok({ reset: true });
  const progress = advanceVisit(proof, now);
  if (!progress.complete) {
    return ok(await visitProof(session, proof.merchantId, { viewedAt: proof.viewedAt, ...progress }));
  }
  await recordEstimatedVisit(db, {
    customerId: session.uid, merchantId: proof.merchantId, viewedAt: new Date(proof.viewedAt),
  }, new Date(now));
  return ok({ complete: true });
});
