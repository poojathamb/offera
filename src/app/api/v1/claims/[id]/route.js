import { db } from "@/db";
import { claims } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, str } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";

export const runtime = "nodejs";

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  const { id } = await ctx.params;
  const [claim] = await db.select().from(claims).where(eq(claims.id, Number(id)));
  // Merchant-level data isolation: only claims of the signed-in business.
  if (!claim || !m || claim.merchantId !== m.id) throw new ApiError("Claim not found.", 404);
  if (claim.status !== "PENDING") throw new ApiError(`This claim is already ${claim.status.toLowerCase()}.`, 409);

  const b = await readBody(req);
  let update;
  if (b.action === "redeem") {
    update = { status: "REDEEMED", redeemedAt: new Date() };
  } else if (b.action === "reject") {
    update = { status: "REJECTED", rejectionReason: str(b.reason, { min: 4, max: 200, label: "Rejection reason" }) };
  } else {
    throw new ApiError("Unknown action.");
  }
  const [row] = await db.update(claims).set(update).where(eq(claims.id, claim.id)).returning();
  return ok({ claim: row });
});