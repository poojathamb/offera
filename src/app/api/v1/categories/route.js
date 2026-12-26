import { uniqueCategories, categoryKey } from "@/lib/category-dedupe.mjs";
import { db } from "@/db";
import { categories, offers } from "@/db/schema";
import { asc, eq, sql } from "@/db/query";
import { referenceRows, handle, ok, readBody, ApiError, requireAuth, str, audit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const admin = req.nextUrl.searchParams.get("admin") === "1";
  const load = () => db.select().from(categories).orderBy(asc(categories.sortOrder));
  const rows = req.nextUrl.searchParams.get("admin") === "1" ? await load() : await referenceRows("categories", load);
  if (admin) {
    requireAuth(await getSession(req), ["ADMIN"]);
    const counts = await db.select({ categoryId: offers.categoryId, n: sql`count(*)::int` }).from(offers).groupBy(offers.categoryId);
    const byId = Object.fromEntries(counts.map((c) => [c.categoryId, c.n]));
    return ok({ categories: rows.map((c) => ({ ...c, offerCount: byId[c.id] || 0 })) });
  }
  return ok({ categories: uniqueCategories(rows.filter((c) => c.active)) });
});

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const b = await readBody(req);
  const name = str(b.name, { min: 2, max: 30, label: "Category name" });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const [dupe] = await db.select().from(categories).where(eq(categories.slug, slug));
  const existing = await db.select().from(categories);
  if (dupe || existing.some(c => categoryKey(c.name) === categoryKey(name))) throw new ApiError("This category already exists.");
  const [row] = await db.insert(categories).values({ name, slug, icon: b.icon || "Tag", sortOrder: Number(b.sortOrder) || 99 }).returning();
  await audit(session, "CREATE_CATEGORY", "category", row.id, { name });
  return ok({ category: row }, 201);
});