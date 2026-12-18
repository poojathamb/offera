import "dotenv/config";
import { MongoClient } from "mongodb";

const uri = process.env.DATABASE_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/offera";
const baseUrl = process.env.SEED_BASE_URL || "http://127.0.0.1:3000";
const reset = process.argv.includes("--reset");
const client = new MongoClient(uri);
await client.connect();
const db = client.db(new URL(uri).pathname.slice(1) || "offera");

if (reset) {
  const collections = [
    "cities", "areas", "categories", "users", "customers", "merchants", "offers",
    "claims", "notifications", "subscriptions", "settings", "audit_logs", "push_tokens", "__counters",
  ];
  await Promise.all(collections.map((name) => db.collection(name).deleteMany({})));
  console.log(`Cleared existing Dealora data in ${db.databaseName}.`);
}

await client.close();

try {
  const response = await fetch(`${baseUrl}/api/v1/cities`, { cache: "no-store" });
  if (!response.ok) throw new Error(`application returned HTTP ${response.status}`);
  const payload = await response.json();
  const cities = payload.cities || [];
  if (cities.length === 0) throw new Error("application returned no cities after seeding");
  console.log(`Demo marketplace data is ready: ${cities.length} cities seeded through ${baseUrl}.`);
} catch (error) {
  console.error(`Could not trigger application seeding at ${baseUrl}. Start the app first, then rerun this command.`);
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
