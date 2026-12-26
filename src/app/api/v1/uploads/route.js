import { uploadImage, cloudinaryConfigured } from "@/lib/cloudinary.mjs";
import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";
import { handle, ok, ApiError, requireAuth, rateLimit } from "@/lib/http";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const dir = () => path.join(process.cwd(), "uploads");

export const POST = handle(async (req) => {
  const session = requireAuth(await getSession(req), ["MERCHANT", "ADMIN"]);
  await rateLimit(`upload:${session.role}:${session.uid}`, 20, 60000);
  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") throw new ApiError("Choose an image file to upload.");
  const ext = TYPES[file.type];
  if (!ext) throw new ApiError("Only JPG, PNG or WebP images are allowed.");
  if (file.size > 3 * 1024 * 1024) throw new ApiError("Image must be smaller than 3 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  // magic-byte check to reject disguised files
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  const isWebp = buf.slice(8, 12).toString() === "WEBP";
  if (!isJpeg && !isPng && !isWebp) throw new ApiError("File content does not match a valid image.");
  if (process.env.CLOUDINARY_URL) {
    if (!cloudinaryConfigured()) throw new ApiError("Image hosting is not configured correctly.", 503);
    try {
      return ok({ url: await uploadImage(file) }, 201);
    } catch (error) {
      console.error("Cloudinary upload failed", error.cloudinaryStatus ?? error.name);
      if (error.cloudinaryStatus === 403) {
        throw new ApiError("Image hosting denied the upload. Ask the site administrator to check Cloudinary permissions.", 503);
      }
      throw new ApiError("Cloudinary could not save this image. Please try again.", 502);
    }
  }
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), name), buf);
  return ok({ url: `/api/v1/uploads?name=${name}` }, 201);
});

export const GET = handle(async (req) => {
  const name = req.nextUrl.searchParams.get("name") || "";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) || name.includes("..")) throw new ApiError("Not found", 404);
  try {
    const buf = await readFile(path.join(dir(), name));
    const ext = name.split(".").pop();
    const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return new Response(buf, { headers: { "Content-Type": mime, "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    throw new ApiError("Not found", 404);
  }
});