export const adminRoles = {
  SUPER: ["*"],
  MODERATOR: ["merchants", "offers", "claims", "fraud", "disputes", "reports", "analytics"],
  SUPPORT: ["disputes", "claims"],
  FINANCE: ["subscriptions", "reports", "analytics"],
};
export function adminAllowed(role, resource) {
  const key = role ?? "SUPER";
  if (!Object.hasOwn(adminRoles, key)) return false;
  const permissions = adminRoles[key];
  return Boolean(permissions && (permissions.includes("*") || permissions.includes(resource)));
}
export function adminResource(path, method = "GET") {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] !== "v1") return null;
  if ((["cities", "areas", "categories"].includes(parts[2]) || parts[2] === "uploads")) return "settings";
  if (parts[2] === "notifications" && method !== "GET") return "notifications";
  if (parts[2] === "admin") return parts[3] || null;
  if (parts[2] === "analytics" && parts[3] === "admin") return "analytics";
  return null;
}
export function onboarding(m, offerCount = 0) {
  return [
    { label: "Business details", done: Boolean(m?.businessName && m?.address && m?.categoryId && m?.description) },
    { label: "Add a shop photo", done: Boolean(m?.coverUrl || m?.logoUrl) },
    { label: "Confirm location", done: Number.isFinite(m?.lat) && Number.isFinite(m?.lng) },
    { label: "Business verification", done: m?.status === "APPROVED" },
    { label: "Create your first offer", done: offerCount > 0 },
  ];
}
export function disputeTransition(current, next) {
  return ({ OPEN: ["IN_REVIEW"], IN_REVIEW: ["RESOLVED", "CLOSED"], RESOLVED: [], CLOSED: [] }[current] || []).includes(next);
}
export function validDisputeReason(reason) {
  return ["OFFER_REFUSED", "WRONG_DISCOUNT", "MISLEADING_OFFER", "CLAIM_REJECTED", "OTHER"].includes(reason);
}
