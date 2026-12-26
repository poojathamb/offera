import { isIP } from "node:net";
export function clientAddress(headers, trustedHops = 0) {
  if (!Number.isSafeInteger(trustedHops) || trustedHops < 1 || trustedHops > 10) return "unidentified";
  const chain = (headers.get("x-forwarded-for") || "").split(",").map(s => s.trim());
  if (chain.length < trustedHops) return "unidentified";
  const candidate = chain[chain.length - trustedHops];
  return isIP(candidate) ? candidate : "unidentified";
}
export function requestAddress(headers, env = process.env) {
  if (env.VERCEL === "1" && env.VERCEL_ENV !== "development") {
    const ip = headers.get("x-vercel-forwarded-for")?.trim();
    if (ip && isIP(ip)) return ip;
    // Vercel overwrites this header at its edge.
    return clientAddress(headers, 1);
  }
  return clientAddress(headers, Number(env.TRUSTED_PROXY_HOPS || 0));
}
export const roleAllowed = (session, roles) => Boolean(session && (!roles || roles.includes(session.role)));
export const ownedClaimFilter = (id, merchantId) => ({ id, merchantId, status: "PENDING" });
export async function processClaim(collection, id, merchantId, update) {
  return collection.findOneAndUpdate(ownedClaimFilter(id, merchantId), { $set: update }, { returnDocument: "after", projection: { _id: 0 } });
}
