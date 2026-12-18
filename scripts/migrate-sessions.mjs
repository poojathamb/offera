
import "dotenv/config";
import { MongoClient } from "mongodb";

const uri =
  process.env.DATABASE_URL ||
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/offera";

const client = new MongoClient(uri);

try {
  await client.connect();

  const db = client.db(
    new URL(uri).pathname.slice(1) || "offera"
  );

  const sessions = db.collection("sessions");

  await sessions.createIndex(
    { sessionIdHash: 1 },
    { unique: true, name: "session_hash_unique" }
  );

  await sessions.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: "session_expiry" }
  );

  await sessions.createIndex(
    { userId: 1, role: 1, revokedAt: 1 },
    { name: "user_active_sessions" }
  );

  console.log("Session migration completed successfully.");
} finally {
  await client.close();
}
