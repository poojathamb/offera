import { and, eq, desc } from "@/db/query";
import { claims } from "@/db/schema";
import { handle, ok, readBody, ApiError, rateLimit, clientIp, requireAuth } from "@/lib/http";
import { getSession } from "@/lib/auth";
import { claimQuery } from "@/lib/queries";
import { isValidPhone, normalizePhone } from "@/lib/constants";

export const runtime = "nodejs";

// Customer claim lookup: phone number acts as the private key, optionally + claim ID.
// Claims are never exposed through public/guessable URLs.
export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit(`lookup:${clientIp(req)}:${session.uid}`, 20, 5 * 60000);
  const b = await readBody(req);
  const conds = [eq(claims.customerId, session.uid)];
  if (b.claimId) conds.push(eq(claims.claimId, String(b.claimId).trim().toUpperCase()));
  const rows = await claimQuery().where(and(...conds)).orderBy(desc(claims.claimedAt)).limit(50);
  return ok({ claims: rows });
});