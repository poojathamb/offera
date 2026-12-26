import { getMongoDb } from "@/db";
import { getSession } from "@/lib/auth";
import { handle, ok, requireAuth } from "@/lib/http";
import { paymentConfigured } from "@/lib/payments";
import { cloudinaryConfigured } from "@/lib/cloudinary.mjs";
export const GET = handle(async req => {
  requireAuth(await getSession(req, ["ADMIN"]), ["ADMIN"]);
  const start = performance.now();
  const db = await getMongoDb();
  await db.command({ ping: 1 });
  const latencyMs = Math.round(performance.now() - start);
  const [queued, open] = await Promise.all([
    db.collection("offers").countDocuments({ pushDue: { $exists: true } }),
    db.collection("disputes").countDocuments({ status: { $in: ["OPEN", "IN_REVIEW"] } }),
  ]);
  return ok({ database: "Connected", latencyMs, queued, open, cloudinary: cloudinaryConfigured(),
    payments: paymentConfigured(), checkedAt: new Date() });
});
