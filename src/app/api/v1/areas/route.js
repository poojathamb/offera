import { db } from "@/db";
import { areas, cities } from "@/db/schema";
import { and, asc, eq } from "@/db/query";
import { referenceRows, handle, ok, readBody, ApiError, requireAuth, str, audit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export const GET = handle(async (req) => {
  const cityId = Number(req.nextUrl.searchParams.get("cityId"));
  const rows = await referenceRows("areas-" + (cityId || 0), async () => cityId
    ? await db.select().from(areas).where(eq(areas.cityId, cityId)).orderBy(asc(areas.name))
    : await db.select().from(areas).orderBy(asc(areas.cityId), asc(areas.name)));
  return ok({ areas: rows });
});

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["ADMIN"]);
  const b = await readBody(req);
  const [city] = await db.select().from(cities).where(eq(cities.id, Number(b.cityId)));
  if (!city) throw new ApiError("Select a valid city.");
  const name = str(b.name, { min: 2, max: 50, label: "Area name" });
  const [dupe] = await db.select().from(areas).where(and(eq(areas.cityId, city.id), eq(areas.name, name)));
  if (dupe) throw new ApiError("This area already exists in the city.");
  const [row] = await db.insert(areas).values({ cityId: city.id, name }).returning();
  await audit(session, "CREATE_AREA", "area", row.id, { name, city: city.name });
  return ok({ area: row }, 201);
});