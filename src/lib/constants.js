// Shared, environment-safe constants and pure helpers (used by server + client).
import { inSchedule } from "./offer-schedule.mjs";

export const BRAND = {
  name: "OfferA",
  tagline: "Discover amazing offers around you.",
  city: "Kolhapur",
};

export const CATEGORY_SEED = [
  { name: "Hotels", slug: "hotels", icon: "Hotel" },
  { name: "Restaurants", slug: "restaurants", icon: "UtensilsCrossed" },
  { name: "Shopping", slug: "shopping", icon: "ShoppingBag" },
  { name: "Fashion", slug: "fashion", icon: "Shirt" },
  { name: "Electronics", slug: "electronics", icon: "Smartphone" },
  { name: "Beauty", slug: "beauty", icon: "Sparkles" },
  { name: "Fitness", slug: "fitness", icon: "Dumbbell" },
  { name: "Healthcare", slug: "healthcare", icon: "HeartPulse" },
  { name: "Education", slug: "education", icon: "GraduationCap" },
  { name: "Automobile", slug: "automobile", icon: "Car" },
  { name: "Entertainment", slug: "entertainment", icon: "Clapperboard" },
  { name: "Travel", slug: "travel", icon: "Plane" },
];

export const PLAN_DEFAULTS = [
  { code: "FREE", name: "Free", price: 0, offerLimit: 1, featuredEligible: false, perks: ["Business profile", "1 active offer", "Basic analytics"] },
  { code: "STARTER", name: "Starter", price: 299, offerLimit: 3, featuredEligible: false, perks: ["3 active offers", "Claim management", "Basic analytics"] },
  { code: "GROWTH", name: "Growth", price: 599, offerLimit: 10, featuredEligible: true, perks: ["10 active offers", "Advanced analytics", "Featured offer eligibility"] },
  { code: "PREMIUM", name: "Premium", price: 999, offerLimit: 25, featuredEligible: true, perks: ["25 active offers", "Priority placement eligibility", "Advanced analytics", "Campaign tools"] },
];

export const OFFER_STATUS = {
  PENDING_REVIEW: { label: "Pending review", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  APPROVED: { label: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  PAUSED: { label: "Paused", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  EXPIRED: { label: "Expired", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

export const CLAIM_STATUS = {
  PENDING: { label: "Pending", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  REDEEMED: { label: "Redeemed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  EXPIRED: { label: "Expired", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

export const MERCHANT_STATUS = {
  PENDING: { label: "Pending", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  APPROVED: { label: "Verified", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REJECTED: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  SUSPENDED: { label: "Suspended", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export const CHART_COLORS = ["#2458D3", "#087F69", "#087CA8", "#C32645", "#173F9F", "#14A997", "#49627F", "#7791B5"];

export function discountLabel(o) {
  if (!o) return "";
  if (o.discountType === "PERCENT") return `${o.discountValue}% OFF`;
  if (o.discountType === "FLAT") return `₹${Number(o.discountValue).toLocaleString("en-IN")} OFF`;
  if (o.discountType === "BOGO") return "BUY 1 GET 1";
  return "SPECIAL DEAL";
}

export function offerLive(o) {
  const now = Date.now();
  return o.status === "APPROVED" && new Date(o.startsAt).getTime() <= now && new Date(o.expiresAt).getTime() >= now && inSchedule(o, new Date(now));
}

export function fmtDate(d, opts) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", opts || { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function timeLeft(d) {
  const ms = new Date(d).getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const days = Math.floor(ms / 86400000);
  if (days > 1) return `${days} days left`;
  if (days === 1) return "1 day left";
  const hrs = Math.max(1, Math.floor(ms / 3600000));
  return `${hrs} hr${hrs > 1 ? "s" : ""} left`;
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v == null || isNaN(v))) return null;
  const R = 6371, toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function fmtKm(km) {
  if (km == null) return null;
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function normalizePhone(p) {
  const digits = String(p || "").replace(/\D/g, "");
  return digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
}

export function isValidPhone(p) {
  return /^[6-9]\d{9}$/.test(normalizePhone(p));
}

export function maskPhone(p) {
  const s = String(p || "");
  return s.length >= 10 ? `${s.slice(0, 2)}••••${s.slice(-4)}` : s;
}

export function initials(name) {
  return String(name || "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}
