import { parseSchedule, nextScheduledAt } from "./offer-schedule.mjs";
import { isAllowedImage } from "@/lib/image-policy.mjs";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { eq } from "@/db/query";
import { ApiError, str, num } from "@/lib/http";

export async function validateOfferBody(b, categoryId) {
  const title = str(b.title, { min: 2, max: 120, label: "Offer name" });
  const description = str(b.description || "", { max: 2000, label: "Description" });
  const [cat] = await db.select().from(categories).where(eq(categories.id, Number(b.categoryId ?? categoryId)));
  if (!cat || !cat.active) throw new ApiError("Select a valid category.");
  const discountType = ["PERCENT", "FLAT", "BOGO", "COMBO"].includes(b.discountType) ? b.discountType : "PERCENT";
  const discountValue = num(b.discountValue, { min: 0, max: 100000, label: "Discount value" });
  if (discountType === "PERCENT" && (discountValue < 1 || discountValue > 95)) throw new ApiError("Percentage discount must be between 1 and 95.");
  if (discountType === "FLAT" && discountValue < 1) throw new ApiError("Enter the flat discount amount.");
  const images = b.photos ?? [b.imageUrl];
  if (!Array.isArray(images) || !images.length || images.length > 5) {
    throw new ApiError("Choose between 1 and 5 photos.");
  }
  const photos = images.map(value => {
    const url = str(value, { min: 4, max: 2000, label: "Offer photo" });
    if (!isAllowedImage(url)) {
      throw new ApiError("Choose a valid offer photo.");
    }
    return url;
  });
  const imageUrl = photos[0];
  const startsAt = b.startsAt ? new Date(b.startsAt) : new Date();
  const expiresAt = b.expiresAt ? new Date(b.expiresAt) : null;
  if (!expiresAt || isNaN(expiresAt.getTime())) throw new ApiError("Select an expiry date.");
  if (isNaN(startsAt.getTime())) throw new ApiError("Select a valid start date.");
  if (expiresAt <= startsAt) throw new ApiError("Expiry date must be after the start date.");
  if (expiresAt <= new Date()) throw new ApiError("Expiry date must be in the future.");
  const maxClaims = num(b.maxClaims, { min: 0, max: 100000, label: "Maximum claims" });
  const maxPerPhone = Math.max(1, num(b.maxPerPhone, { min: 1, max: 10, label: "Claims per phone", def: 1 }));
  const terms = str(b.terms || "", { max: 2000, label: "Terms" });
  const schedule = parseSchedule(b);
  if (!schedule) throw new ApiError("Choose valid weekdays and a daily time range ending after it starts.");
  if (!nextScheduledAt({ ...schedule, startsAt, expiresAt })) throw new ApiError("No scheduled hours remain before expiry.");
  return { ...schedule, title, description, categoryId: cat.id, discountType, discountValue, imageUrl, photos, terms, startsAt, expiresAt, maxClaims, maxPerPhone };
}