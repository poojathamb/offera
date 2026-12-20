import "dotenv/config";
import { MongoClient } from "mongodb";

// Run against the intended deployment after taking a backup and reviewing duplicates.
const uri = process.env.DATABASE_URL || process.env.MONGODB_URI;
if (!uri) throw new Error("DATABASE_URL or MONGODB_URI is required.");
const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(new URL(uri).pathname.slice(1) || "offera");
  await db.collection("admin_mfa_challenges").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection("security_rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection("claims").createIndex({ claimId: 1 }, {
    unique: true, partialFilterExpression: { claimId: { $type: "string" } }, name: "claims_claim_id_unique"
  });
  console.log("Security indexes ready.");
} finally {
  await client.close();
}
