import "dotenv/config";
import { MongoClient } from "mongodb";

const uri = process.env.DATABASE_URL || process.env.MONGODB_URI;
if (!uri) throw new Error("Set DATABASE_URL or MONGODB_URI first.");
const client = new MongoClient(uri);
try {
  const db = client.db(new URL(uri).pathname.slice(1) || "offera");
  const fields = {
    users: ["id", "email", "username", "phone"],
    customers: ["id", "email", "phone"],
    merchants: ["id", "userId"],
    offers: ["id", "merchantId", "status"],
    claims: ["id", "customerId", "merchantId", "offerId"],
    settings: ["key"],
  };
  for (const [name, keys] of Object.entries(fields)) {
    const collection = db.collection(name);
    const indexes = await collection.listIndexes().toArray().catch(error => {
      if (error.code === 26) return [];
      throw error;
    });
    for (const key of keys) {
      // Reuse existing compound prefixes and preserve unique security indexes.
      if (indexes.some(i => Object.keys(i.key)[0] === key && !i.hidden && !i.sparse &&
        (!i.partialFilterExpression || i.partialFilterExpression[key]?.$type === "string"))) continue;
      await collection.createIndex({ [key]: 1 });
      console.log("Indexed", name, key);
    }
  }
} finally {
  await client.close();
}
