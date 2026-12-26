import { inSchedule } from "@/lib/offer-schedule.mjs";
import { randomInt } from "node:crypto";
import { db } from "@/db";
import { offers, merchants, claims } from "@/db/schema";
import { and, eq, desc, ilike, or, gte, lte, sql } from "@/db/query";
import { handle, ok, readBody, ApiError, rateLimit, clientIp, requireAuth, notify } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { claimQuery } from "@/lib/queries";
import { isValidPhone, normalizePhone } from "@/lib/constants";

export const runtime = "nodejs";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newClaimId() {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `DL-${s}`;
}

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit(`claim:${clientIp(req)}:${session.uid}`, 6, 60000);
  const b = await readBody(req);
  const offerId = Number(b.offerId);
  const customerName = String(session.name || "").trim().replace(/\s+/g, " ");
  const customerPhone = normalizePhone(session.phone);
  if (!offerId) throw new ApiError("Offer not found.");
  if (customerName.length < 2 || customerName.length > 60) throw new ApiError("Please enter your full name.");
  if (!/^[a-zA-Z\u0900-\u097F .'-]+$/.test(customerName)) throw new ApiError("Name can only contain letters and spaces.");
  if (!isValidPhone(customerPhone)) throw new ApiError("Enter a valid 10-digit Indian mobile number.");
  if (b.acceptTerms !== true) throw new ApiError("Please accept the offer terms to continue.");
  await rateLimit(`claim-phone:${customerPhone}`, 12, 3600000);

  const result = await db.transaction(async (tx) => {
    const [o] = await tx.select().from(offers).where(eq(offers.id, offerId)).for("update");
    if (!o) throw new ApiError("Offer not found.", 404);
    const now = new Date();
    if (o.status !== "APPROVED") throw new ApiError("This offer is not published yet.", 409);
    if (new Date(o.startsAt) > now) throw new ApiError("This offer hasn't started yet.", 409);
    if (new Date(o.expiresAt) < now) throw new ApiError("Sorry, this offer has expired.", 410);
    if (!inSchedule(o, now)) throw new ApiError("This offer is outside its scheduled hours.", 409);
    const [m] = await tx.select().from(merchants).where(eq(merchants.id, o.merchantId));
    if (!m || m.status !== "APPROVED") throw new ApiError("This business is not accepting claims right now.", 409);

    const existing = await tx.select().from(claims).where(and(eq(claims.offerId, offerId), eq(claims.customerId, session.uid)));
    const pending = existing.find((c) => c.status === "PENDING");
    const counted = existing.filter((c) => c.status === "PENDING" || c.status === "REDEEMED");
    if (counted.length >= o.maxPerPhone) {
      if (pending) return { claim: pending, duplicate: true, businessName: m.businessName, offerTitle: o.title };
      throw new ApiError(`This offer allows ${o.maxPerPhone} claim${o.maxPerPhone > 1 ? "s" : ""} per mobile number, and you've used yours.`, 409);
    }
    if (o.maxClaims > 0 && o.claimCount >= o.maxClaims) throw new ApiError("All slots for this offer have been claimed.", 409);

    let claimId = newClaimId();
    for (let i = 0; i < 5; i++) {
      const [dupe] = await tx.select({ id: claims.id }).from(claims).where(eq(claims.claimId, claimId));
      if (!dupe) break;
      claimId = newClaimId();
    }
    const [claim] = await tx.insert(claims).values({
      claimId, offerId, merchantId: o.merchantId, customerId: session.uid, customerName, customerPhone, status: "PENDING",
    }).returning();
    await tx.update(offers).set({ claimCount: o.claimCount + 1 }).where(eq(offers.id, offerId));
    return { claim, duplicate: false, businessName: m.businessName, offerTitle: o.title };
  });

  if (!result.duplicate) {
    await notify({
      audience: "MERCHANT", merchantId: result.claim.merchantId, type: "CLAIM",
      title: "New customer claim", body: `${customerName} claimed “${result.offerTitle}”. Review it in Customer Claims.`,
    });
  }
  return ok({ ...result, offerTitle: result.offerTitle }, result.duplicate ? 200 : 201);
});

// Merchant: list own claims only (identity derived from session, never from client).
export const GET = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["MERCHANT", "CUSTOMER"]);
  if (session.role === "CUSTOMER") {
    const rows = await claimQuery().where(eq(claims.customerId, session.uid)).orderBy(desc(claims.claimedAt)).limit(100);
    return ok({ claims: rows, total: rows.length, page: 1, pages: 1 });
  }
  const m = await getMerchantFor(session);
  if (!m) throw new ApiError("Merchant profile not found.", 404);
  const sp = req.nextUrl.searchParams;
  const conds = [eq(claims.merchantId, m.id)];
  const st = sp.get("status");
  if (st && st !== "ALL") conds.push(eq(claims.status, st));
  const q = (sp.get("q") || "").trim();
  if (q) conds.push(or(ilike(claims.customerName, `%${q}%`), ilike(claims.customerPhone, `%${q}%`), ilike(claims.claimId, `%${q}%`), ilike(offers.title, `%${q}%`)));
  const from = sp.get("from"), to = sp.get("to");
  if (from) conds.push(gte(claims.claimedAt, new Date(from)));
  if (to) conds.push(lte(claims.claimedAt, new Date(new Date(to).getTime() + 86400000)));

  const page = Number(sp.get("page") || 1);
  const limit = Math.min(50, Number(sp.get("limit") || 20));
  const { rows, total } = await claimQuery().where(and(...conds)).orderBy(desc(claims.claimedAt)).page(page, limit);
  const countRows = await db.select({ status: claims.status, n: sql`count(*)::int` }).from(claims).where(eq(claims.merchantId, m.id)).groupBy(claims.status);
  const counts = { ALL: 0, PENDING: 0, REDEEMED: 0, REJECTED: 0, EXPIRED: 0 };
  countRows.forEach((r) => { counts[r.status] = r.n; counts.ALL += r.n; });

  return ok({ claims: rows, total, page, pages: Math.max(1, Math.ceil(total / limit)), counts });
});
