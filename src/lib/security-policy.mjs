import { isIP } from "node:net";
export function clientAddress(headers, trustedHops = 0) {
  if (!Number.isSafeInteger(trustedHops) || trustedHops < 1 || trustedHops > 10) return "unidentified";
  const chain = (headers.get("x-forwarded-for") || "").split(",").map(s => s.trim());
  if (chain.length < trustedHops) return "unidentified";
  const candidate = chain[chain.length - trustedHops];
  return isIP(candidate) ? candidate : "unidentified";
}
export const roleAllowed = (session, roles) => Boolean(session && (!roles || roles.includes(session.role)));
export const ownedClaimFilter = (id, merchantId) => ({ id, merchantId, status: "PENDING" });
export async function processClaim(collection, id, merchantId, update) {
  return collection.findOneAndUpdate(ownedClaimFilter(id, merchantId), { $set: update }, { returnDocument: "after", projection: { _id: 0 } });
}
