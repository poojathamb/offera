import { isAllowedImage } from "@/lib/image-policy.mjs";
import { db } from "@/db";
import { categories, areas } from "@/db/schema";
import { eq } from "@/db/query";
import { ApiError, str } from "@/lib/http";
import { isValidPhone, normalizePhone } from "@/lib/constants";

export async function profileChanges(b, merchant) {
  const update = { updatedAt: new Date() };
  if (b.businessName != null) update.businessName = str(b.businessName, { min: 3, max: 90, label: "Business name" });
  if (b.description != null) update.description = str(b.description, { max: 600, label: "Description" });
  if (b.address != null) update.address = str(b.address, { min: 8, max: 220, label: "Address" });
  if (b.ownerName != null) update.ownerName = str(b.ownerName, { min: 2, max: 90, label: "Owner name" });
  if (b.phone != null) {
    if (!isValidPhone(b.phone)) throw new ApiError("Enter a valid 10-digit business phone number.");
    update.phone = normalizePhone(b.phone);
  }
  if (b.email !== undefined) {
    const email = str(b.email, { max: 254, label: "Business email" }).toLowerCase();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new ApiError("Enter a valid business email.");
    update.email = email || null;
  }
  if (b.propertyPhotos !== undefined) {
    const photos = b.propertyPhotos;
    const cloud = process.env.CLOUDINARY_URL && new URL(process.env.CLOUDINARY_URL).hostname;
    if (!Array.isArray(photos) || photos.length > 5 || photos.some(url =>
      typeof url !== "string" || !(/^\/api\/v1\/uploads\?name=[\w-]+\.(jpg|png|webp)$/.test(url) ||
        (cloud && url.startsWith("https://res.cloudinary.com/" + cloud + "/image/upload/") &&
          /\/image\/upload\/v\d+\/offera\/[\w-]+\.(jpg|png|webp)$/.test(url)))
    )) throw new ApiError("Choose up to 5 uploaded property photos.");
    update.propertyPhotos = photos;
  }
  for (const key of ["coverUrl", "logoUrl"]) {
    if (b[key] === undefined) continue;
    const url = str(b[key], { max: 2048, label: "Image URL" });
    if (url && !isAllowedImage(url)) throw new ApiError("Choose a valid image.");
    update[key] = url || null;
  }
  if (b.categoryId !== undefined) {
    const [category] = await db.select().from(categories).where(eq(categories.id, Number(b.categoryId)));
    if (!category) throw new ApiError("Select a valid category.");
    update.categoryId = category.id;
  }
  if (b.areaId !== undefined) {
    update.areaId = b.areaId ? Number(b.areaId) : null;
    if (b.areaId) {
      const [area] = await db.select().from(areas).where(eq(areas.id, update.areaId));
      if (!area || area.cityId !== merchant.cityId) throw new ApiError("Choose an area in this city.");
    }
  }
  if (b.lat != null || b.lng != null) {
    if (!Number.isFinite(b.lat) || !Number.isFinite(b.lng) || Math.abs(b.lat) > 90 || Math.abs(b.lng) > 180) {
      throw new ApiError("Choose a valid map location.");
    }
    update.lat = b.lat;
    update.lng = b.lng;
  }
  return update;
}
