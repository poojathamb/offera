"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  BadgeCheck, MapPin, CalendarDays, Clock, Share2, Bookmark, Ticket, Eye, Flame,
  ChevronRight, CheckCircle2, Navigation, Store, ShieldCheck,
} from "lucide-react";
import { CustomerShell } from "@/components/nav";
import { useApp } from "@/components/store";
import { useFetch } from "@/lib/client";
import { CatIcon, SectionHead, EmptyState, StatusPill } from "@/components/ui";
import { OfferGrid, BusinessAvatar, DiscountBadge } from "@/components/offer";
import { BusinessMap } from "@/components/map";
import RedeemModal from "@/components/redeem";
import { discountLabel, fmtDate, timeLeft, offerLive } from "@/lib/constants";

export default function OfferPage() {
  const { id } = useParams();
  const gallery = useRef(null);
  const { bookmarks, toggleBookmark, toast } = useApp();
  const { data, loading, error } = useFetch(`/offers/${id}`, [id]);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const offer = data?.offer;
  const saved = offer && bookmarks.includes(offer.id);
  const live = offer && offerLive(offer);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: offer.title, text: `$<Localized text={discountLabel(offer)} /> at ${offer.merchant.businessName} — via OfferA`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Offer link copied!");
      }
    } catch {}
  };

  if (error) {
    return (
      <CustomerShell>
        <div className="container-app pt-12">
          <EmptyState icon={Ticket} title="Offer unavailable" body={error.message}
            action={<Link href="/" className="btn-primary btn-sm"><Localized text={"Browse live offers"} /></Link>} />
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell shop={offer?.merchant} visit={data?.visit}>
      <div className="container-app pt-5 sm:pt-7">
        <nav className="flex items-center gap-1 text-[12px] font-bold text-muted">
          <Link href="/" className="hover:text-primary">{<Localized text={"Home"} />}</Link>
          <ChevronRight size={12} />
          <span className="text-primary">{offer?.category?.name || <Localized text={"Offer"} />}</span>
          <ChevronRight size={12} />
          <span className="max-w-[180px] truncate">{offer?.title || "…"}</span>
        </nav>

        {loading && !offer ? (
          <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
            <div className="space-y-4">
              <div className="skeleton aspect-[16/10] rounded-3xl" />
              <div className="skeleton h-32 rounded-2xl" />
            </div>
            <div className="skeleton h-96 rounded-3xl" />
          </div>
        ) : offer && (
          <>
            <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
              {/* LEFT */}
              <div className="min-w-0 space-y-5">
                <motion.div initial={{ opacity: 0, scale: 0.99 }} animate={{ opacity: 1, scale: 1 }} className="relative overflow-hidden rounded-3xl">
                  <div ref={gallery} className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar">
                    {(offer.photos || [offer.imageUrl]).map((url, index) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={index} {...imageProps(url, 1600, "(max-width: 1024px) 100vw, 800px")} decoding="async" alt={offer.title} loading={index ? "lazy" : "eager"} className="aspect-[16/10] w-full shrink-0 snap-center object-cover" />
                    ))}
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14102e]/40 via-transparent to-transparent" />
                  {offer.photos?.length > 1 && (
                    <div className="absolute bottom-3 right-4 flex gap-2">
                      {[-1, 1].map(direction => (
                        <button key={direction} type="button" aria-label={direction < 0 ? "Previous photo" : "Next photo"}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface/95 text-ink shadow-md"
                          onClick={() => {
                            const el = gallery.current;
                            const count = offer.photos.length;
                            const next = (Math.round(el.scrollLeft / el.clientWidth) + direction + count) % count;
                            el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
                          }}>
                          <ChevronRight size={16} className={direction < 0 ? "rotate-180" : ""} />
                        </button>
                      ))}
                    </div>
                  )}
                  <DiscountBadge offer={offer} className="absolute left-4 top-4 px-3 py-1.5 text-[13px]" />
                  <div className="absolute right-4 top-4 flex gap-2">
                    <LocalizedElement as="button" onClick={share} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface/95 text-ink shadow-md transition hover:text-primary" aria-label="Share offer"><Share2 size={15} /></LocalizedElement>
                    <LocalizedElement as="button"
                      onClick={() => { toggleBookmark(offer.id); toast(saved ? "Removed from saved offers." : "Offer saved!"); }}
                      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface/95 shadow-md transition ${saved ? "text-primary" : "text-ink hover:text-primary"}`}
                      aria-label="Save offer"
                    >
                      <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
                    </LocalizedElement>
                  </div>
                </motion.div>

                {!live && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
                    <StatusPill status={new Date(offer.expiresAt) < new Date() ? "EXPIRED" : offer.status} />
                    <p className="text-[12.5px] font-bold text-blue-800"><Localized text={"This offer is not currently claimable."} /></p>
                  </div>
                )}

                <div className="card p-5">
                  <h2 className="text-[15px] font-bold text-ink"><Localized text={"About this offer"} /></h2>
                  <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-muted">{offer.description || <Localized text={"Ask the store for full details when you visit."} />}</p>
                  <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4 text-[12px] font-bold text-muted">
                    <span className="flex items-center gap-1.5"><Eye size={13} /> {offer.viewCount}{" "}<Localized text={" views"} /></span>
                    <span className="flex items-center gap-1.5"><Flame size={13} className="text-bluex" /> {offer.claimCount}{" "}<Localized text={" claimed"} /></span>
                    <span className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-mint" />{" "}<Localized text={" Verified by OfferA"} /></span>
                  </div>
                </div>

                <div className="card p-5">
                  <h2 className="text-[15px] font-bold text-ink"><Localized text={"Terms & Conditions"} /></h2>
                  {(offer.weekdays?.length > 0 || offer.dailyStartMinute != null) && <p className="mt-2 text-sm text-muted">
                    {offer.weekdays?.length > 0 && offer.weekdays.map(d => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ")}
                    {offer.dailyStartMinute != null && " · " + [offer.dailyStartMinute, offer.dailyEndMinute].map(n =>
                      String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0")).join("–") + " IST"}
                  </p>}
                  <ul className="mt-3 space-y-2.5">
                    {(offer.terms || "Present your Claim ID at the store.").split("\n").filter(Boolean).map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint" /> {t}
                      </li>
                    ))}
                    <li className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint" />{" "}<Localized text={" Your claim stays PENDING until the merchant confirms it in-store."} /></li>
                  </ul>
                </div>

                <div className="card overflow-hidden">
                  <div className="flex items-center justify-between px-5 pt-5">
                    <h2 className="text-[15px] font-bold text-ink"><Localized text={"Where to redeem"} /></h2>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${offer.merchant.lat},${offer.merchant.lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="btn-outline btn-sm"
                    >
                      <Navigation size={13} />{" "}<Localized text={" Navigate"} /></a>
                  </div>
                  <p className="flex items-start gap-1.5 px-5 pb-4 pt-1.5 text-[12.5px] font-semibold text-muted">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-primary" /> {offer.merchant.address}
                  </p>
                  <BusinessMap lat={offer.merchant.lat} lng={offer.merchant.lng} icon={offer.category?.icon} className="h-60 rounded-none border-0 border-t border-line" />
                </div>
              </div>

              {/* RIGHT STICKY CARD */}
              <div>
                <div className="lg:sticky lg:top-24 space-y-4">
                  <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="card p-5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-extrabold text-primary">
                        <CatIcon icon={offer.category?.icon} size={12} /> {offer.category?.name}
                      </span>
                      <span className="flex items-center gap-1 text-[11.5px] font-extrabold text-muted">
                        <Clock size={12} /> <Localized text={timeLeft(offer.expiresAt)} />
                      </span>
                    </div>
                    <h1 className="mt-3 text-[21px] font-extrabold leading-tight tracking-tight text-ink">{offer.title}</h1>
                    <p className="mt-1.5 text-[26px] font-extrabold tracking-tight text-primary"><Localized text={discountLabel(offer)} /></p>

                    <Link href={`/business/${offer.merchant.id}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-paper p-3 transition hover:bg-primary-soft/60">
                      <BusinessAvatar m={offer.merchant} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 text-[13.5px] font-bold text-ink">
                          <span className="truncate">{offer.merchant.businessName}</span>
                          {offer.merchant.verified && <BadgeCheck size={14} className="shrink-0 text-primary" />}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11.5px] font-semibold text-muted">{offer.merchant.address}</p>
                      </div>
                      <ChevronRight size={16} className="shrink-0 text-muted" />
                    </Link>

                    <div className="mt-4 space-y-2 text-[12.5px] font-semibold text-muted">
                      <p className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><CalendarDays size={13} />{" "}<Localized text={" Validity"} /></span>
                        <span className="font-bold text-ink">{fmtDate(offer.startsAt, { day: "numeric", month: "short" })} – {fmtDate(offer.expiresAt)}</span>
                      </p>
                      <p className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><Ticket size={13} />{" "}<Localized text={" Per customer"} /></span>
                        <span className="font-bold text-ink">{offer.maxPerPhone}{" "}<Localized text={" claim"} />{offer.maxPerPhone > 1 ? "s" : ""}{" "}<Localized text={" / mobile"} /></span>
                      </p>
                    </div>

                    {offer.maxClaims > 0 && (
                      <div className="mt-4">
                        <div className="flex justify-between text-[11.5px] font-extrabold">
                          <span className={offer.remaining <= Math.max(3, offer.maxClaims * 0.1) ? "text-rosex" : "text-primary"}>
                            {offer.remaining > 0 ? `${offer.remaining} of ${offer.maxClaims} left` : <Localized text={"Fully claimed"} />}
                          </span>
                          <span className="text-muted">{Math.round((offer.claimCount / offer.maxClaims) * 100)}<Localized text={"% claimed"} /></span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, (offer.claimCount / offer.maxClaims) * 100)}%` }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                            className="h-full rounded-full bg-gradient-to-r from-action to-action-deep"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => setRedeemOpen(true)}
                      disabled={!live || offer.remaining === 0}
                      className="btn-primary mt-5 hidden h-12 w-full text-[15px] lg:inline-flex"
                    >
                      <Ticket size={17} /> {offer.remaining === 0 ? <Localized text={"Fully claimed"} /> : live ? <Localized text={"Redeem Offer"} /> : <Localized text={"Not available"} />}
                    </button>
                    <p className="mt-2.5 hidden text-center text-[11px] font-semibold text-muted lg:block"><Localized text={"Only your name + mobile number. No signup, no OTP."} /></p>
                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <button onClick={() => { toggleBookmark(offer.id); toast(saved ? "Removed from saved offers." : "Offer saved!"); }} className="btn-outline btn-sm">
                        <Bookmark size={13} fill={saved ? "currentColor" : "none"} className={saved ? "text-primary" : ""} /> {saved ? <Localized text={"Saved"} /> : <Localized text={"Save offer"} />}
                      </button>
                      <button onClick={share} className="btn-outline btn-sm"><Share2 size={13} />{" "}<Localized text={" Share"} /></button>
                    </div>
                  </motion.div>

                  <Link href={`/business/${offer.merchant.id}`} className="card flex items-center gap-2.5 p-4 transition hover:border-primary/30">
                    <Store size={16} className="text-primary" />
                    <span className="text-[13px] font-bold text-ink"><Localized text={"View all offers from this business"} /></span>
                    <ChevronRight size={15} className="ml-auto text-muted" />
                  </Link>
                </div>
              </div>
            </div>

            {data.related?.length > 0 && (
              <div className="mt-10">
                <SectionHead title={`More ${offer.category?.name} offers`} sub={`Similar deals in ${offer.city?.name}`} />
                <OfferGrid offers={data.related} cols="grid-cols-2 lg:grid-cols-4" />
              </div>
            )}
          </>
        )}
      </div>

      {/* MOBILE STICKY CTA */}
      {offer && (
        <div className="fixed-redemption-cta fixed inset-x-0 z-[90] border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-primary"><Localized text={discountLabel(offer)} /></p>
              <p className="truncate text-[10.5px] font-bold text-muted">{offer.merchant.businessName}</p>
            </div>
            <button onClick={() => setRedeemOpen(true)} disabled={!live || offer.remaining === 0} className="btn-primary h-11 flex-1">
              <Ticket size={15} /> {offer.remaining === 0 ? <Localized text={"Fully claimed"} /> : <Localized text={"Redeem Offer"} />}
            </button>
          </div>
        </div>
      )}
      {offer && <div className="h-16 lg:hidden" />}

      {offer && <RedeemModal offer={offer} open={redeemOpen} onClose={() => setRedeemOpen(false)} />}
    </CustomerShell>
  );
}
