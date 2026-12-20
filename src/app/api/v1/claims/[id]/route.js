import { processClaim } from "@/lib/security-policy.mjs";
import { getMongoDb } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, str } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";

export const runtime = "nodejs";
export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req, ["MERCHANT"]), ["MERCHANT"]);
  const merchant = await getMerchantFor(session);
  const id = Number((await ctx.params).id);
  if (!merchant || !Number.isSafeInteger(id)) throw new ApiError("Claim not found.", 404);
  const body = await readBody(req);
  let update;
  if (body.action === "redeem") update = { status: "REDEEMED", redeemedAt: new Date() };
  else if (body.action === "reject") update = { status: "REJECTED", rejectionReason: str(body.reason, { min: 4, max: 200, label: "Rejection reason" }) };
  else throw new ApiError("Unknown action.");
  const coll = (await getMongoDb()).collection("claims");
  const row = await processClaim(coll, id, merchant.id, update);
  if (!row) {
    const exists = await coll.findOne({ id, merchantId: merchant.id }, { projection: { status: 1 } });
    throw new ApiError(exists ? "This claim has already been processed." : "Claim not found.", exists ? 409 : 404);
  }
  return ok({ claim: row });
});
