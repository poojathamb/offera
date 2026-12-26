import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { getMongoDb, withMongoTransaction, closeMongoConnection } = await import("../src/db/query.ts");
const apply = process.argv.includes("--apply");
try {
  const raw = await getMongoDb();
  const now = new Date(), soon = new Date(+now + 3 * 86400000);
  const due = await raw.collection("subscriptions").find({
    status: "ACTIVE", expiresAt: { $lte: soon }
  }).limit(1000).toArray();
  let reminders = 0, expired = 0;
  for (const sub of due) {
    if (!apply) continue;
    const result = await withMongoTransaction(async (db, session) => {
      const opts = { session };
      const current = await db.collection("subscriptions").findOne({ id: sub.id, status: "ACTIVE" }, opts);
      if (!current) return "";
      if (current.expiresAt <= now) {
        await db.collection("subscriptions").updateOne({ id: sub.id, status: "ACTIVE" }, { $set: { status: "EXPIRED" } }, opts);
        const other = await db.collection("subscriptions").findOne({
          merchantId: current.merchantId, status: "ACTIVE", expiresAt: { $gt: now }
        }, opts);
        if (!other) await db.collection("merchants").updateOne({ id: current.merchantId, plan: current.plan },
          { $set: { plan: "FREE", updatedAt: now } }, opts);
        return "expired";
      }
      const marker = "renewal:" + current.id + ":" + new Date(current.expiresAt).toISOString();
      const exists = await db.collection("subscription_reminders").findOne({ _id: marker }, opts);
      if (exists) return "";
      await db.collection("subscription_reminders").insertOne({ _id: marker, createdAt: now }, opts);
      const counter = await db.collection("__counters").findOneAndUpdate({ _id: "notifications" }, { $inc: { value: 1 } },
        { ...opts, upsert: true, returnDocument: "after" });
      await db.collection("notifications").insertOne({ id: counter.value, audience: "MERCHANT", merchantId: current.merchantId,
        title: "Subscription expiring soon", body: "Review your plan before it expires.", type: "SYSTEM", read: false, createdAt: now }, opts);
      return "reminder";
    });
    if (result === "expired") expired++;
    if (result === "reminder") reminders++;
  }
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", candidates: due.length, reminders, expired }));
} finally { await closeMongoConnection(); }
