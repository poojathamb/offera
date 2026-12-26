import { uploadImage, cloudinaryConfigured } from "@/lib/cloudinary.mjs";
import { readImageForm, normalizeImage, ImageInputError } from "@/lib/image-upload.mjs";
import { mkdir, writeFile, readFile } from "fs/promises";
import { randomUUID } from "node:crypto";
import path from "path";
import { handle, ok, ApiError, requireAuth, rateLimit, clientIp } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
const dir = () => path.join(process.cwd(), "uploads");

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["MERCHANT", "ADMIN"]);
  await rateLimit(`upload:${session.role}:${session.uid}`, 20, 60000);
  await rateLimit(`upload-ip:${clientIp(req)}`, 60, 60000);
  if ((process.env.NODE_ENV === "production" || process.env.CLOUDINARY_URL) && !cloudinaryConfigured()) {
    throw new ApiError("Image hosting is not configured correctly.", 503);
  }
  let file;
  try {
    const form = await readImageForm(req);
    file = await normalizeImage(form.get("file"));
  } catch (error) {
    if (error instanceof ImageInputError) throw new ApiError(error.message, error.status);
    throw error;
  }
  if (cloudinaryConfigured()) {
    try { return ok({ url: await uploadImage(file) }, 201); }
    catch (error) {
      console.error("Cloudinary upload failed", error.cloudinaryStatus ?? error.name);
      throw new ApiError("Image hosting could not save this image. Please try again.", 502);
    }
  }
  const name = randomUUID() + ".webp";
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), name), Buffer.from(await file.arrayBuffer()), { flag: "wx" });
  return ok({ url: `/api/v1/uploads?name=${name}` }, 201);
});

export const GET = handle(async (req) => {
  const name = req.nextUrl.searchParams.get("name") || "";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp)$/i.test(name) || name.includes("..")) {
    throw new ApiError("Not found", 404);
  }
  try {
    const buf = await readFile(path.join(dir(), name));
    const ext = name.split(".").pop().toLowerCase();
    const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return new Response(buf, { headers: { "Content-Type": mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch { throw new ApiError("Not found", 404); }
});
