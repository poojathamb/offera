import { config } from "dotenv";
import { MongoClient } from "mongodb";

config({ path: [".env.local", ".env"], quiet: true });
const uri = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const database = client.db(/^mongodb(?:\+srv)?:\/\/[^/?]+\/[^/?]+/.test(uri) ? undefined : "offera");
  await database.collection("security_rate_limits").createIndex(
    { expiresAt: 1 }, { expireAfterSeconds: 0, name: "rate_limit_expiry" }
  );
  console.log("Rate-limit expiration index is ready.");
} finally {
  await client.close();
}
