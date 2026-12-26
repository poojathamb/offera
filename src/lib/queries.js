import { db } from "@/db";
import { offers, merchants, categories, cities, areas, claims } from "@/db/schema";
import { eq } from "@/db/query";

const offerFields = {
  id: offers.id,
  title: offers.title,
  description: offers.description,
  discountType: offers.discountType,
  discountValue: offers.discountValue,
  imageUrl: offers.imageUrl,
  photos: offers.photos,
  terms: offers.terms,
  startsAt: offers.startsAt,
  expiresAt: offers.expiresAt,
  maxClaims: offers.maxClaims,
  maxPerPhone: offers.maxPerPhone,
  status: offers.status,
  rejectionReason: offers.rejectionReason,
  featured: offers.featured,
  featuredOrder: offers.featuredOrder,
  featuredUntil: offers.featuredUntil,
  claimCount: offers.claimCount,
  viewCount: offers.viewCount,
  createdAt: offers.createdAt,
  merchantPk: offers.merchantId,
  mId: merchants.id,
  mName: merchants.businessName,
  mLogo: merchants.logoUrl,
  mCover: merchants.coverUrl,
  mAddress: merchants.address,
  mLat: merchants.lat,
  mLng: merchants.lng,
  mVerified: merchants.verified,
  mStatus: merchants.status,
  mPlan: merchants.plan,
  mAreaId: merchants.areaId,
  catId: categories.id,
  catName: categories.name,
  catSlug: categories.slug,
  catIcon: categories.icon,
  cityId: cities.id,
  cityName: cities.name,
  citySlug: cities.slug,
};

export const offerProjection = Object.fromEntries(Object.entries(offerFields).map(([name, field]) =>
  [name, field.table === offers ? "$" + field.key : "$" + field.table.collectionName + "." + field.key]
));

export function offerQuery() {
  return db.select(offerFields)
    .from(offers)
    .innerJoin(merchants, eq(offers.merchantId, merchants.id))
    .innerJoin(categories, eq(offers.categoryId, categories.id))
    .innerJoin(cities, eq(offers.cityId, cities.id));
}

export function shapeOffer(r, areaName = null) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    discountType: r.discountType,
    discountValue: r.discountValue,
    imageUrl: r.imageUrl,
    photos: r.photos?.length ? r.photos : [r.imageUrl],
    terms: r.terms,
    startsAt: r.startsAt,
    expiresAt: r.expiresAt,
    maxClaims: r.maxClaims,
    maxPerPhone: r.maxPerPhone,
    status: r.status,
    rejectionReason: r.rejectionReason,
    featured: r.featured,
    featuredOrder: r.featuredOrder,
    featuredUntil: r.featuredUntil,
    claimCount: r.claimCount,
    viewCount: r.viewCount,
    createdAt: r.createdAt,
    merchantId: r.mId,
    cityId: r.cityId,
    categoryId: r.catId,
    merchant: {
      id: r.mId,
      businessName: r.mName,
      logoUrl: r.mLogo,
      coverUrl: r.mCover,
      address: r.mAddress,
      lat: r.mLat,
      lng: r.mLng,
      verified: r.mVerified,
      status: r.mStatus,
      plan: r.mPlan,
      areaName: areaName,
    },
    category: { id: r.catId, name: r.catName, slug: r.catSlug, icon: r.catIcon },
    city: { id: r.cityId, name: r.cityName, slug: r.citySlug },
  };
}

export async function areaMap() {
  const rows = await db.select().from(areas);
  return Object.fromEntries(rows.map((a) => [a.id, a.name]));
}

export function claimQuery() {
  return db
    .select({
      id: claims.id,
      claimId: claims.claimId,
      offerId: claims.offerId,
      merchantId: claims.merchantId,
      customerName: claims.customerName,
      customerPhone: claims.customerPhone,
      status: claims.status,
      claimedAt: claims.claimedAt,
      redeemedAt: claims.redeemedAt,
      rejectionReason: claims.rejectionReason,
      offerTitle: offers.title,
      offerImage: offers.imageUrl,
      offerExpiry: offers.expiresAt,
      discountType: offers.discountType,
      discountValue: offers.discountValue,
      businessName: merchants.businessName,
      cityId: merchants.cityId,
    })
    .from(claims)
    .innerJoin(offers, eq(claims.offerId, offers.id))
    .innerJoin(merchants, eq(claims.merchantId, merchants.id));
}