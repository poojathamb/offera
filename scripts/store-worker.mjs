import { config } from "dotenv";
import { MongoClient } from "mongodb";
import * as webpush from "web-push";
import { pushReady, installAlertIndexes } from "../src/lib/store-alerts.mjs";
import { deliverBatch } from "../src/lib/store-worker.mjs";
import { setTimeout as sleep } from "node:timers/promises";

config({ path: [".env.local", ".env"], quiet: true });
const env = process.env;
const uri = env.DATABASE_URL || env.MONGODB_URI;
if (!uri || !pushReady()) throw Error("Configure the database and Web Push keys before starting the worker.");
webpush.setVapidDetails(env.WEB_PUSH_CONTACT, env.WEB_PUSH_PUBLIC_KEY, env.WEB_PUSH_PRIVATE_KEY);
const client = new MongoClient(uri, { maxPoolSize: 5 });
let running = true;
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { running = false; });
try {
  const db = client.db();
  if (["admin", "config", "local", "test"].includes(db.databaseName)) throw Error("Specify the application database.");
  await installAlertIndexes(db);
  const send = (subscription, data) => webpush.sendNotification(subscription, data, { TTL: 300, timeout: 8000, urgency: "low" });
  do {
    const result = await deliverBatch(db, send);
    if (!result.idle) console.log(JSON.stringify({ event: "store_push", ...result }));
    if (process.argv.includes("--once")) break;
    if (running) await sleep(result.idle ? 15000 : 1000);
  } while (running);
} finally { await client.close(); }
