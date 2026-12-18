import { SignJWT, jwtVerify } from "jose";

const secret = () => new TextEncoder().encode(process.env.JWT_SECRET);
const audience = "offera-shop-visit";

export async function visitProof(session, merchantId, previous = {}) {
  if (session?.role !== "CUSTOMER" || !process.env.JWT_SECRET) return null;
  const viewedAt = previous.viewedAt ?? Date.now();
  const token = await new SignJWT({ merchantId, viewedAt, since: previous.since, last: previous.last })
    .setProtectedHeader({ alg: "HS256" }).setSubject(String(session.uid)).setAudience(audience)
    .setExpirationTime(Math.floor(viewedAt / 1000) + 86400).sign(secret());
  return { token, viewedAt, uid: session.uid };
}

export async function readVisitProof(token, uid) {
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"], audience, subject: String(uid), requiredClaims: ["exp"],
    });
    return payload;
  } catch {
    return null;
  }
}
