import { db } from "@/db";
import { cities } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, audit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { id } = await ctx.params;
  const b = await readBody(req);
  const update = {};
  if (b.name != null) update.name = String(b.name).slice(0, 40);
  if (b.active != null) update.active = !!b.active;
  if (b.sortOrder != null) update.sortOrder = Number(b.sortOrder) || 0;
  if (b.lat != null && !isNaN(Number(b.lat))) update.lat = Number(b.lat);
  if (b.lng != null && !isNaN(Number(b.lng))) update.lng = Number(b.lng);
  const [row] = await db.update(cities).set(update).where(eq(cities.id, Number(id))).returning();
  if (!row) throw new ApiError("City not found.", 404);
  await audit(session, "UPDATE_CITY", "city", id, update);
  return ok({ city: row });
});