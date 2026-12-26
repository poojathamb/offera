import sharp from "sharp";

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 64 * 1024;

export class ImageInputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

// Bound the stream even when Content-Length is missing or inaccurate.
export async function readImageForm(req) {
  const length = req.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_MULTIPART_BYTES)) {
    throw new ImageInputError("Upload is too large.", 413);
  }
  const type = req.headers.get("content-type") || "";
  if (!/^multipart\/form-data\s*;/i.test(type) || !req.body) throw new ImageInputError("Expected an image upload.");
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_MULTIPART_BYTES) {
        await reader.cancel();
        throw new ImageInputError("Upload is too large.", 413);
      }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { "content-type": type } }).formData();
  } catch { throw new ImageInputError("Invalid upload form."); }
}

export async function normalizeImage(file) {
  if (!file || typeof file === "string" || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
    throw new ImageInputError("Choose a JPG, PNG or WebP image.");
  }
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new ImageInputError("Image must be smaller than 3 MB.", 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    const options = { limitInputPixels: 20_000_000, failOn: "error", animated: false };
    const metadata = await sharp(bytes, options).metadata();
    const expected = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    if (expected[metadata.format] !== file.type || (metadata.pages || 1) > 1 ||
        !metadata.width || !metadata.height || metadata.width > 10000 || metadata.height > 10000) {
      throw new Error("Invalid image");
    }
    const output = await sharp(bytes, options).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
    if (output.length > MAX_IMAGE_BYTES) throw new Error("Image too large");
    return new File([output], "image.webp", { type: "image/webp" });
  } catch { throw new ImageInputError("Image is invalid, too large in dimensions, or unsupported."); }
}
