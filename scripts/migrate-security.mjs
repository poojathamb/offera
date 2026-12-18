import "dotenv/config";
import { MongoClient } from "mongodb";

const uri = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const client = new MongoClient(uri);
await client.connect();
const db = client.db(new URL(uri).pathname.slice(1) || "offera");
await db.collection("users").updateMany({}, {
  $set: { status: "ACTIVE", phoneVerified: false, mustChangePassword: false, failedLoginAttempts: 0, sessionVersion: 0, updatedAt: new Date() },
});
await db.collection("users").updateMany(
  { $or: [{ email: { $regex: "@demo\\.dealora\\.in$" } }, { email: { $in: ["admin@dealora.in", "moderator@dealora.in"] } }] },
  { $set: { active: false, status: "DISABLED", passwordHash: null, sessionVersion: 1, updatedAt: new Date() }, $unset: { email: "", phone: "", username: "" } }
);
await db.collection("claims").updateMany({ customerId: { $exists: false } }, { $set: { customerId: null } });
for (const name of ["users_email_unique", "users_username_unique", "users_phone_unique"]) {
  try {
    await db.collection("users").dropIndex(name);
  } catch (error) {
    if (error?.codeName !== "IndexNotFound") throw error;
  }
}
await Promise.all([
  db.collection("users").createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } }, name: "users_email_unique" }),
  db.collection("users").createIndex({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: "string" } }, name: "users_username_unique" }),
  db.collection("users").createIndex({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } }, name: "users_phone_unique" }),
  db.collection("claims").createIndex({ customerId: 1, claimedAt: -1 }, { name: "claims_customer_date" }),
  db.collection("claims").createIndex({ offerId: 1, customerId: 1, status: 1 }, { name: "claims_offer_customer_status" }),
  db.collection("claims").createIndex({ merchantId: 1, claimedAt: -1 }, { name: "claims_merchant_date" }),
  db.collection("offers").createIndex({ status: 1, cityId: 1, startsAt: 1, expiresAt: 1 }, { name: "offers_discovery" }),
  db.collection("offers").createIndex({ merchantId: 1, createdAt: -1 }, { name: "offers_merchant_date" }),
  db.collection("merchants").createIndex({ status: 1, cityId: 1 }, { name: "merchants_status_city" }),
  db.collection("security_rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "rate_limit_expiry" }),
  db.collection("otp_challenges").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "otp_challenge_expiry" }),
]);
console.log("Security migration completed without deleting existing data.");
await client.close();
