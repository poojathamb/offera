import { visitProof } from "@/lib/visit-proof";
import { db, getMongoDb } from "@/db";
import { offers } from "@/db/schema";
import { and, eq, gte, lte, ne } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, notify } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { offerQuery, shapeOffer, areaMap } from "@/lib/queries";
import { offerLive } from "@/lib/constants";
import { validateOfferBody } from "@/lib/offer-validate";

export const runtime = "nodejs";

export const GET = handle(async (req, ctx) => {
  await ensureSeeded();
  const { id } = await ctx.params;
  const oid = Number(id);
  if (!oid) throw new ApiError("Offer not found.", 404);
  const areasById = await areaMap();
  const [row] = await offerQuery().where(eq(offers.id, oid));
  if (!row) throw new ApiError("Offer not found.", 404);
  const offer = shapeOffer(row, areasById[row.mAreaId]);

  const session = await getSession(req);
  const isAdmin = session && session.role === "ADMIN";
  const m = session?.role === "MERCHANT" ? await getMerchantFor(session) : null;
  const isOwner = m && m.id === offer.merchantId;
  if (!offerLive(offer) && !isAdmin && !isOwner) throw new ApiError("This offer is no longer available.", 404);

  if (!isOwner && !isAdmin) {
    const mongo = await getMongoDb();
    await mongo.collection("offers").updateOne({ id: oid }, { $inc: { viewCount: 1 } });
  }

  const now = new Date();
  const related = (
    await offerQuery().where(
      and(eq(offers.status, "APPROVED"), eq(offers.categoryId, offer.categoryId), eq(offers.cityId, offer.cityId), ne(offers.id, oid), lte(offers.startsAt, now), gte(offers.expiresAt, now))
    ).limit(4)
  ).map((r) => shapeOffer(r, areasById[r.mAreaId]));

  const remaining = offer.maxClaims > 0 ? Math.max(0, offer.maxClaims - offer.claimCount) : null;
  return ok({ visit: await visitProof(session, offer.merchantId), offer: { ...offer, remaining }, related, canManage: !!(isOwner || isAdmin) });
});

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  const { id } = await ctx.params;
  const [offer] = await db.select().from(offers).where(eq(offers.id, Number(id)));
  if (!offer || !m || offer.merchantId !== m.id) throw new ApiError("Offer not found.", 404);

  const b = await readBody(req);
  let update = {};
  if (b.action === "pause") {
    if (offer.status !== "APPROVED") throw new ApiError("Only active offers can be paused.");
    update = { status: "PAUSED" };
  } else if (b.action === "resume") {
    if (offer.status !== "PAUSED") throw new ApiError("Only paused offers can be resumed.");
    if (new Date(offer.expiresAt) <= new Date()) throw new ApiError("This offer has expired. Edit the dates and resubmit instead.");
    update = { status: "APPROVED" };
  } else if (b.action === "resubmit") {
    update = { status: "PENDING_REVIEW", rejectionReason: null };
    await notify({ audience: "ADMINS", title: "Offer resubmitted", body: `${m.businessName} resubmitted “${offer.title}” for review.`, type: "OFFER" });
  } else {
    const data = await validateOfferBody(b, offer.categoryId ?? m.categoryId);
    update = { ...data, rejectionReason: null };
    if (["APPROVED", "REJECTED", "PAUSED"].includes(offer.status)) {
      update.status = "PENDING_REVIEW";
      await notify({ audience: "ADMINS", title: "Offer awaiting review", body: `${m.businessName} updated “${data.title}”. Changes need approval.`, type: "OFFER" });
    }
  }
  update.updatedAt = new Date();
  const [row] = await db.update(offers).set(update).where(eq(offers.id, offer.id)).returning();
  return ok({ offer: row });
});
