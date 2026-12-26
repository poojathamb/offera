import { db } from "@/db";
import { cities, merchants } from "@/db/schema";
import { asc, eq, sql } from "@/db/query";
import { referenceRows, handle, ok, readBody, ApiError, requireAuth, str, audit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const load = () => db.select().from(cities).orderBy(asc(cities.sortOrder));
  const rows = req.nextUrl.searchParams.get("admin") === "1" ? await load() : await referenceRows("cities", load);
  if (req.nextUrl.searchParams.get("admin") === "1") {
    requireAuth(await getSession(req), ["ADMIN"]);
    const counts = await db.select({ cityId: merchants.cityId, n: sql`count(*)::int` }).from(merchants).groupBy(merchants.cityId);
    const byId = Object.fromEntries(counts.map((c) => [c.cityId, c.n]));
    return ok({ cities: rows.map((c) => ({ ...c, merchantCount: byId[c.id] || 0 })) });
  }
  return ok({ cities: rows });
});

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const b = await readBody(req);
  const name = str(b.name, { min: 2, max: 40, label: "City name" });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const [dupe] = await db.select().from(cities).where(eq(cities.slug, slug));
  if (dupe) throw new ApiError("This city already exists.");
  const lat = Number(b.lat), lng = Number(b.lng);
  if (isNaN(lat) || isNaN(lng)) throw new ApiError("Enter valid map coordinates for the city centre.");
  const [row] = await db.insert(cities).values({
    name, slug, state: str(b.state || "Maharashtra", { max: 40 }), lat, lng, active: !!b.active, sortOrder: Number(b.sortOrder) || 99,
  }).returning();
  await audit(session, "CREATE_CITY", "city", row.id, { name });
  return ok({ city: row }, 201);
});