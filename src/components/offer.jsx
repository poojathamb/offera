"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";

import Link from "next/link";
import { motion } from "framer-motion";
import { Bookmark, MapPin, Clock, BadgeCheck, ChevronRight, Flame } from "lucide-react";
import { useApp } from "@/components/store";
import { CatIcon, CardSkeleton, EmptyState } from "@/components/ui";
import { discountLabel, timeLeft, fmtKm, initials } from "@/lib/constants";

export function BookmarkButton({ id, floating = true, className = "" }) {
  const { bookmarks, toggleBookmark, toast } = useApp();
  const saved = bookmarks.includes(id);
  return (
    <motion.button
      whileTap={{ scale: 0.82 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleBookmark(id);
        toast(saved ? "Removed from saved offers." : "Saved! Find it in Profile → Saved Offers.", saved ? "info" : "success");
      }}
      aria-label={saved ? "Remove bookmark" : "Save offer"}
      className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors ${
        floating ? "bg-surface/95 shadow-md backdrop-blur" : "border border-line bg-surface"
      } ${saved ? "text-primary" : "text-ink/70 hover:text-primary"} ${className}`}
    >
      <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
    </motion.button>
  );
}

export function DiscountBadge({ offer, className = "" }) {
  return (
    <span className={`inline-flex items-center rounded-lg bg-accent px-2 py-1 text-[11px] font-extrabold tracking-wide text-white shadow-[0_6px_14px_-4px_rgba(36,88,211,0.6)] ${className}`}>
      <Localized text={discountLabel(offer)} />
    </span>
  );
}

export function OfferCard({ offer, index = 0 }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.045, 0.4), ease: "easeOut" }}
      className="card offer-tile group overflow-hidden transition-shadow duration-300 hover:shadow-[0_2px_4px_rgba(20,32,51,0.05),0_20px_44px_-16px_rgba(36,88,211,0.22)]"
    >
        <div className="relative aspect-[4/3] overflow-hidden bg-primary-soft">
          <Link href={`/offer/${offer.id}`} aria-label={`${offer.title} at ${offer.merchant?.businessName || "local business"}`} className="absolute inset-0 block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            {...imageProps(offer.imageUrl, 800, "(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 300px")} decoding="async"
            alt={offer.title}
            width="640"
            height="480"
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          />
          </Link>
          <DiscountBadge offer={offer} className="absolute left-2.5 top-2.5" />
          <BookmarkButton id={offer.id} className="offer-tile-save absolute right-2.5 top-2.5" />
          {offer.distanceKm != null && (
            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-surface/95 px-2 py-0.5 text-[10.5px] font-bold text-ink shadow">
              {fmtKm(offer.distanceKm)}{" "}<Localized text={" away"} /></span>
          )}
        </div>
        <Link href={`/offer/${offer.id}`} className="offer-tile-info block min-h-[145px] p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary">
          <p className="flex items-center gap-1 text-[11.5px] font-semibold text-muted">
            <span className="truncate">{offer.merchant?.businessName}</span>
            {offer.merchant?.verified && <BadgeCheck size={13} className="shrink-0 text-primary" />}
          </p>
          <h3 className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[14px] font-bold leading-snug text-ink sm:text-[15px]">
            {offer.title}
          </h3>
          <div className="offer-tile-meta mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <span className="inline-flex items-center gap-1 rounded-md bg-paper px-1.5 py-0.5">
              <CatIcon icon={offer.category?.icon} size={11} /> <Localized text={offer.category?.name} />
            </span>
            <span className="flex min-w-0 items-center gap-0.5 truncate">
              <MapPin size={11} className="shrink-0" />
              <span className="truncate">{offer.merchant?.areaName || offer.city?.name}</span>
            </span>
          </div>
          <div className="offer-tile-footer mt-2.5 flex items-center justify-between border-t border-line pt-2.5">
            <span className="flex items-center gap-1 text-[11px] font-bold text-muted">
              <Clock size={11.5} /> <Localized text={timeLeft(offer.expiresAt)} />
            </span>
            {offer.claimCount > 0 && (
              <span className="flex items-center gap-1 text-[11px] font-bold text-muted">
                <Flame size={11.5} className="text-bluex" /> {offer.claimCount}{" "}<Localized text={" claimed"} /></span>
            )}
          </div>
        </Link>
    </motion.article>
  );
}

export function OfferGrid({ offers, loading, skeletons = 6, emptyTitle = "No offers found", emptyBody, emptyAction, cols = "grid-cols-2 lg:grid-cols-3" }) {
  if (loading && !offers?.length) {
    return (
      <div className={`grid ${cols} gap-3 sm:gap-4`}>
        {Array.from({ length: skeletons }).map((_, i) => <CardSkeleton key={i} />)}
      </div>
    );
  }
  if (!offers?.length) {
    return <EmptyState title={emptyTitle} body={emptyBody || "Try a different category, search term or city — new offers land every day."} action={emptyAction} />;
  }
  return (
    <div className={`grid ${cols} gap-3 sm:gap-4`}>
      {offers.map((o, i) => <OfferCard key={o.id} offer={o} index={i} />)}
    </div>
  );
}

export function BusinessAvatar({ m, size = "h-11 w-11", text = "text-sm" }) {
  return m.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...imageProps(m.logoUrl, 80)} decoding="async" alt={m.businessName} className={`${size} shrink-0 rounded-xl object-cover`} />
  ) : m.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...imageProps(m.coverUrl, 80)} decoding="async" alt={m.businessName} className={`${size} shrink-0 rounded-xl object-cover`} />
  ) : (
    <span className={`${size} ${text} flex shrink-0 items-center justify-center rounded-xl bg-primary-soft font-extrabold text-primary`}>
      {initials(m.businessName)}
    </span>
  );
}

export function BusinessRow({ m, index = 0 }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.05, 0.35), duration: 0.3 }}>
      <Link href={`/business/${m.id}`} className="card group flex items-center gap-3 p-3 transition hover:border-primary/30">
        <BusinessAvatar m={m} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[13.5px] font-bold text-ink">
            <span className="truncate">{m.businessName}</span>
            {m.verified && <BadgeCheck size={14} className="shrink-0 text-primary" />}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] font-semibold text-muted">
            <CatIcon icon={m.category?.icon} size={11} />
            <Localized text={m.category?.name} /> · {m.areaName || m.cityName}
            {m.distanceKm != null && <span className="text-primary">· {fmtKm(m.distanceKm)}</span>}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-extrabold text-primary">
          {m.activeOffers}{" "}<Localized text={" offer"} />{m.activeOffers === 1 ? "" : "s"}
        </span>
        <ChevronRight size={16} className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
      </Link>
    </motion.div>
  );
}
