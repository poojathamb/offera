import { distanceKm } from "./constants.js";

export function nearbyShop(shops, point, now) {
  const { lat, lng, accuracy, timestamp } = point;
  if (![lat, lng, accuracy, timestamp].every(Number.isFinite) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180 || accuracy <= 0 || accuracy > 30 ||
      timestamp > now + 5000 || now - timestamp > 30000) return null;
  const matches = shops.filter(shop => {
    const distance = distanceKm(lat, lng, shop.lat, shop.lng);
    return distance != null && distance <= 0.05;
  });
  return matches.length === 1 ? matches[0] : null;
}

// Use server time and discard progress after a gap between samples.
export function advanceVisit(proof, now) {
  const since = proof.last && now >= proof.last && now - proof.last <= 60000 ? proof.since : now;
  return { since, last: now, complete: now - since >= 300000 };
}
