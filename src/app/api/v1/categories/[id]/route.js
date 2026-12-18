import { db } from "@/db";
import { categories, offers } from "@/db/schema";
import { eq, sql } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, audit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export const PATCH = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { id } = await ctx.params;
  const b = await readBody(req);
  const update = {};
  if (b.name != null) update.name = String(b.name).slice(0, 30);
  if (b.icon != null) update.icon = String(b.icon).slice(0, 30);
  if (b.active != null) update.active = !!b.active;
  if (b.sortOrder != null) update.sortOrder = Number(b.sortOrder) || 0;
  const [row] = await db.update(categories).set(update).where(eq(categories.id, Number(id))).returning();
  if (!row) throw new ApiError("Category not found.", 404);
  await audit(session, "UPDATE_CATEGORY", "category", id, update);
  return ok({ category: row });
});

export const DELETE = handle(async (req, ctx) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const { id } = await ctx.params;
  const [used] = await db.select({ n: sql`count(*)::int` }).from(offers).where(eq(offers.categoryId, Number(id)));
  if (used.n > 0) throw new ApiError(`This category has ${used.n} offer(s). Deactivate it instead of deleting.`, 409);
  await db.delete(categories).where(eq(categories.id, Number(id)));
  await audit(session, "DELETE_CATEGORY", "category", id);
  return ok({ ok: true });
});