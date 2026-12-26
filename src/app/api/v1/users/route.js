import { NextResponse } from "next/server";
import { isValidPhone, normalizePhone } from "@/lib/constants";
import { db, getMongoDb } from "@/db";
import { claims, customers } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, rateLimit, clientIp, requireAuth } from "@/lib/http";
import { getSession, clearRoleSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit(`del:${clientIp(req)}:${session.uid}`, 3, 10 * 60000);
  const b = await readBody(req);
  if (b.action !== "delete-account") throw new ApiError("Unknown action.");
  await db.update(claims)
    .set({ customerName: "Deleted Customer", customerPhone: "deleted", customerId: null })
    .where(eq(claims.customerId, session.uid));
  await db.update(customers).set({ active: false, status: "DELETED", sessionVersion: Number(session.sessionVersion || 0) + 1 }).where(eq(customers.id, session.uid));
  const raw = await getMongoDb();
  await raw.collection("store_follows").deleteOne({ _id: session.uid });
  await raw.collection("store_devices").deleteMany({ customerId: session.uid });
  await raw.collection("disputes").updateMany({ customerId: session.uid }, { $set: { customerId: null } });
  return clearRoleSessionCookie(NextResponse.json({ ok: true }), req, "CUSTOMER");
});

export const PATCH = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["CUSTOMER", "MERCHANT", "ADMIN"]);
  const body = await readBody(req);
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 60) throw new ApiError("Enter a valid full name.");
  const collection = session.role === "CUSTOMER" ? "customers" : "users";
  const mongo = await getMongoDb();
  const changes = { name, updatedAt: new Date() };
  if (body.phone !== undefined && body.phone !== (session.phone ?? "")) {
    const value = String(body.phone).trim();
    const phone = normalizePhone(value);
    if ((value || session.role !== "ADMIN") && (!/^[+0-9 ()-]+$/.test(value) || !isValidPhone(phone))) {
      throw new ApiError("Enter a valid 10-digit mobile number.");
    }
    if (phone) {
      for (const table of ["users", "customers"]) {
        const filter = table === collection ? { phone, id: { $ne: session.uid } } : { phone };
        if (await mongo.collection(table).findOne(filter, { projection: { _id: 1 } })) {
          throw new ApiError("This mobile number is already registered.", 409);
        }
      }
    }
    changes.phone = phone || null;
    changes.phoneVerified = false;
  }
  try {
    const user = await mongo.collection(collection).findOneAndUpdate(
      { id: session.uid, role: session.role, active: true },
      { $set: changes },
      { returnDocument: "after", projection: { _id: 0, id: 1, name: 1, phone: 1, role: 1 } }
    );
    if (!user) throw new ApiError("Account unavailable.", 404);
    return ok({ user: { uid: user.id, name: user.name, phone: user.phone, role: user.role } });
  } catch (error) {
    if (error.code === 11000) throw new ApiError("This mobile number is already registered.", 409);
    throw error;
  }
});
