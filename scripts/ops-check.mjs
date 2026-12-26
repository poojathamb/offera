import { MongoClient } from "mongodb";
import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });
const uri = process.env.DATABASE_URL || process.env.MONGODB_URI;
if (!uri) throw Error("Database required");
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, timeoutMS: 8000, maxPoolSize: 2 });
const incidents = [];
let pingMs;
try {
  await client.connect();
  const db = client.db();
  const start = performance.now();
  await db.command({ping:1});
  pingMs = Math.round(performance.now()-start);
  if (pingMs > 1000) incidents.push("slow_database");
  const cutoff = new Date(Date.now()-300000);
  if (await db.collection("ops_health").findOne({_id:"otp",lastFailure:{$gte:cutoff}})) incidents.push("otp_delivery_failed");
  if (await db.collection("offers").findOne({pushDue:{$lt:cutoff}},{projection:{_id:1}})) incidents.push("store_push_backlog");
} catch { incidents.push("database_error"); }
finally { await client.close(); }
const report = JSON.stringify({service:"offera",incidents,pingMs});
console.log(report);
if (incidents.length) {
  process.exitCode = 1;
  if (process.env.OPS_ALERT_URL) {
    try {
      const url = new URL(process.env.OPS_ALERT_URL);
      if (url.protocol !== "https:") throw Error();
      const response = await fetch(url,{ method:"POST", headers:{"content-type":"application/json"},
        body:report, redirect:"error", signal:AbortSignal.timeout(5000) });
      if (!response.ok) throw Error();
    } catch { console.error("Monitoring webhook unavailable"); }
  }
}
