import "dotenv/config";
import { MongoClient } from "mongodb";
import { ensureVisitIndexes } from "../src/lib/shop-visits.mjs";

const uri = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const client = new MongoClient(uri);
try {
  await ensureVisitIndexes(client.db(new URL(uri).pathname.slice(1) || "offera"));
  console.log("Shop visit index ready.");
} finally {
  await client.close();
}
