import { getMongoDb } from "@/db";
import { getSession } from "@/lib/auth";
import { handle, ok, readBody, ApiError, requireAuth, audit } from "@/lib/http";
import { disputeTransition } from "@/lib/operations.mjs";

export const GET = handle(async req => {
  requireAuth(await getSession(req, ["ADMIN"]), ["ADMIN"]);
  const rows = await (await getMongoDb()).collection("disputes")
    .find({}, { projection: { _id: 0, customerId: 0 } }).sort({ createdAt: -1 }).limit(200).toArray();
  return ok({ disputes: rows });
});

export const PATCH = handle(async req => {
  const s = requireAuth(await getSession(req, ["ADMIN"]), ["ADMIN"]);
  const b = await readBody(req);
  const note = typeof b.note === "string" ? b.note.trim() : "";
  if (typeof b.id !== "string" || note.length < 3 || note.length > 1000) throw new ApiError("Provide a review note.");
  const db = await getMongoDb();
  const col = db.collection("disputes");
  const row = await col.findOne({ id: b.id });
  if (!row || !disputeTransition(row.status, b.status)) throw new ApiError("Invalid dispute transition.", 409);
  const result = await col.updateOne({ _id: row._id, status: row.status }, {
    $set: { status: b.status, resolutionNote: note, updatedAt: new Date(), reviewedBy: s.uid }
  });
  if (!result.matchedCount) throw new ApiError("Dispute changed. Refresh and try again.", 409);
  await audit(s, "UPDATE_DISPUTE", "dispute", row.id, { status: b.status });
  return ok({ ok: true });
});
