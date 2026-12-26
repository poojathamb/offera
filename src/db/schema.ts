export type TableDefinition = {
  collectionName: string;
  fields: Record<string, { table: TableDefinition; key: string }>;
  defaults?: Record<string, unknown | (() => unknown)>;
  [key: string]: unknown;
};

function defineTable(
  name: string,
  fieldNames: string[],
  defaults: Record<string, unknown | (() => unknown)> = {}
): TableDefinition {
  const table = { collectionName: name, fields: {} as TableDefinition["fields"], defaults } as TableDefinition;
  for (const key of fieldNames) {
    table.fields[key] = { table, key };
    table[key] = table.fields[key];
  }
  return table;
}

const now = () => new Date();

export const cities = defineTable("cities", ["id", "name", "slug", "state", "lat", "lng", "active", "sortOrder", "createdAt"], {
  state: "Maharashtra",
  active: true,
  sortOrder: 0,
  createdAt: now,
});
export const areas = defineTable("areas", ["id", "cityId", "name", "createdAt"], { createdAt: now });
export const categories = defineTable("categories", ["id", "name", "slug", "icon", "sortOrder", "active", "createdAt"], {
  icon: "Tag",
  sortOrder: 0,
  active: true,
  createdAt: now,
});
export const users = defineTable("users", [
  "id", "name", "email", "username", "phone", "passwordHash", "role", "active", "status",
  "phoneVerified", "emailVerified", "mustChangePassword", "failedLoginAttempts", "lockedUntil", "sessionVersion",
  "lastLoginAt", "adminRole", "createdAt", "updatedAt",
], {
  role: "MERCHANT",
  active: true,
  status: "ACTIVE",
  phoneVerified: false,
  emailVerified: false,
  mustChangePassword: false,
  failedLoginAttempts: 0,
  sessionVersion: 0,
  createdAt: now,
  updatedAt: now,
});
export const customers = defineTable("customers", [
  "id", "name", "email", "phone", "passwordHash", "role", "active", "status",
  "phoneVerified", "emailVerified", "mustChangePassword", "failedLoginAttempts", "lockedUntil", "sessionVersion",
  "lastLoginAt", "createdAt", "updatedAt",
], {
  role: "CUSTOMER",
  active: true,
  status: "ACTIVE",
  phoneVerified: false,
  emailVerified: false,
  mustChangePassword: false,
  failedLoginAttempts: 0,
  sessionVersion: 0,
  createdAt: now,
  updatedAt: now,
});
export const merchants = defineTable("merchants", [
  "id", "userId", "businessName", "ownerName", "phone", "email", "categoryId", "cityId", "areaId",
  "address", "description", "logoUrl", "coverUrl", "propertyPhotos", "lat", "lng", "status", "verified", "plan", "createdAt", "updatedAt",
], { description: "", status: "PENDING", verified: false, plan: "FREE", createdAt: now, updatedAt: now });
export const offers = defineTable("offers", [
  "id", "merchantId", "cityId", "categoryId", "title", "description", "discountType", "discountValue", "imageUrl", "photos",
  "terms", "startsAt", "expiresAt", "weekdays", "dailyStartMinute", "dailyEndMinute", "maxClaims", "maxPerPhone", "status", "rejectionReason", "featured",
  "featuredOrder", "featuredUntil", "claimCount", "viewCount", "createdAt", "updatedAt",
], {
  description: "", discountType: "PERCENT", discountValue: 0, terms: "", startsAt: now, maxClaims: 0,
  maxPerPhone: 1, status: "PENDING_REVIEW", featured: false, featuredOrder: 0, claimCount: 0, viewCount: 0,
  createdAt: now, updatedAt: now,
});
export const claims = defineTable("claims", [
  "id", "claimId", "offerId", "merchantId", "customerId", "customerName", "customerPhone", "status", "claimedAt",
  "redeemedAt", "rejectionReason",
], { status: "PENDING", claimedAt: now });
export const notifications = defineTable("notifications", [
  "id", "audience", "merchantId", "cityId", "title", "body", "type", "read", "createdAt",
], { audience: "CUSTOMERS", body: "", type: "INFO", read: false, createdAt: now });
export const subscriptions = defineTable("subscriptions", [
  "id", "merchantId", "plan", "price", "status", "startedAt", "expiresAt", "paymentRef", "createdAt",
], { price: 0, status: "ACTIVE", startedAt: now, createdAt: now });
export const settings = defineTable("settings", ["key", "value", "updatedAt"], { updatedAt: now });
export const auditLogs = defineTable("audit_logs", [
  "id", "adminId", "adminName", "action", "entityType", "entityId", "meta", "createdAt",
], { adminName: "System", entityType: "", entityId: "", createdAt: now });
export const pushTokens = defineTable("push_tokens", [
  "id", "token", "role", "cityId", "merchantId", "createdAt",
], { role: "CUSTOMER", createdAt: now });

export const sessions = defineTable("sessions", [
  "id",
  "sessionIdHash",
  "userId",
  "role",
  "sessionVersion",
  "userAgent",
  "ipAddress",
  "createdAt",
  "lastActivity",
  "expiresAt",
  "revokedAt",
], {
  createdAt: now,
  lastActivity: now,
  revokedAt: null,
});
