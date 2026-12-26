import { randomUUID } from "node:crypto";
import { getMongoDb } from "@/db";
import { getSession } from "@/lib/auth";
import { handle, ok, readBody, ApiError, requireAuth, rateLimit } from "@/lib/http";
import { validDisputeReason } from "@/lib/operations.mjs";

export const GET = handle(async req => {
  const s = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  const rows = await (await getMongoDb()).collection("disputes")
    .find({ customerId: s.uid }, { projection: { _id: 0, customerId: 0 } }).sort({ createdAt: -1 }).limit(50).toArray();
  return ok({ disputes: rows });
});

export const POST = handle(async req => {
  const s = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit("dispute:" + s.uid, 5, 3600000);
  const b = await readBody(req);
  const details = typeof b.details === "string" ? b.details.trim() : "";
  if (!validDisputeReason(b.reason) || details.length < 10 || details.length > 2000 || typeof b.claimId !== "string")
    throw new ApiError("Select a reason and provide 10–2000 characters of detail.");
  const db = await getMongoDb();
  const claim = await db.collection("claims").findOne({ claimId: b.claimId.trim(), customerId: s.uid });
  if (!claim) throw new ApiError("Claim not found.", 404);
  const row = { id: randomUUID(), claimId: claim.claimId, merchantId: claim.merchantId, customerId: s.uid,
    reason: b.reason, details, status: "OPEN", createdAt: new Date(), updatedAt: new Date() };
  try {
    // A stable claim key prevents duplicate tickets even on simultaneous requests.
    await db.collection("disputes").insertOne({ _id: "claim:" + claim.claimId, ...row });
  } catch (e) {
    if (e.code === 11000) throw new ApiError("A dispute already exists for this claim.", 409);
    throw e;
  }
  const { customerId: _customerId, ...result } = row;
  return ok({ dispute: result }, 201);
});
