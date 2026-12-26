"use client";
import { FollowStore } from "@/components/follow-store";
import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";

import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { BadgeCheck, MapPin, Navigation, Phone, CalendarDays, Ticket } from "lucide-react";
import { CustomerShell } from "@/components/nav";
import { useFetch } from "@/lib/client";
import { CatIcon, SectionHead, EmptyState } from "@/components/ui";
import { OfferGrid, BusinessAvatar } from "@/components/offer";
import { BusinessMap } from "@/components/map";
import { fmtDate } from "@/lib/constants";

export default function BusinessPage() {
  const { id } = useParams();
  const { data, loading, error } = useFetch(`/merchants/${id}`, [id]);
  const m = data?.merchant;

  if (error) {
    return (
      <CustomerShell>
        <div className="container-app pt-12">
          <EmptyState title="Business not found" body={error.message} action={<Link href="/" className="btn-primary btn-sm"><Localized text={"Back to offers"} /></Link>} />
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell shop={m} visit={data?.visit}>
      <div className="container-app pt-5 sm:pt-7">
        {loading && !m ? (
          <div className="space-y-4">
            <div className="skeleton h-56 rounded-3xl" />
            <div className="skeleton h-32 rounded-2xl" />
          </div>
        ) : m && (
          <>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...imageProps(m.coverUrl || m.propertyPhotos?.[0], 1600, "(max-width: 1200px) 100vw, 1200px")} decoding="async" alt={m.businessName} className="h-52 w-full object-cover sm:h-64" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#14102e]/90 via-[#14102e]/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5 sm:p-7">
                <BusinessAvatar m={m} size="h-16 w-16 sm:h-20 sm:w-20" text="text-xl" />
                <div className="min-w-0 pb-1">
                  <h1 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-white sm:text-[28px]">
                    <span className="truncate">{m.businessName}</span>
                    {m.verified && <BadgeCheck size={20} className="shrink-0 text-white" />}
                  </h1>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-bold text-white/80">
                    <span className="flex items-center gap-1"><CatIcon icon={m.catIcon} size={12} /> {m.catName}</span>
                    <span className="flex items-center gap-1"><MapPin size={12} /> {m.areaName ? `${m.areaName}, ` : ""}{m.cityName}</span>
                    <span className="flex items-center gap-1"><CalendarDays size={12} />{" "}<Localized text={" Since "} />{" "}{fmtDate(m.createdAt, { month: "short", year: "numeric" })}</span>
                  </p>
                </div>
              </div>
            </motion.div>
            {m.propertyPhotos?.length > (m.coverUrl ? 0 : 1) && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {m.propertyPhotos.slice(m.coverUrl ? 0 : 1).map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img {...imageProps(url, 240)} alt={m.businessName + " photo " + (i + 1)} loading="lazy" className="h-28 w-40 rounded-xl object-cover" />
                  </a>
                ))}
              </div>
            )}

            <FollowStore key={m.id} id={m.id} initial={data.following} />
            <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="min-w-0">
                <div className="card p-5">
                  <h2 className="text-[15px] font-bold text-ink"><Localized text={"About"} /></h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{m.description || <Localized text={"A local favourite on OfferA."} />}</p>
                  <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-3 text-[12.5px] font-semibold text-muted">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-primary" /> {m.address}
                  </p>
                </div>
                <div className="mt-6">
                  <SectionHead title={`Live offers (${data.offers?.length || 0})`} sub="Claim with just your name and mobile number" />
                  <OfferGrid offers={data.offers} loading={loading} cols="grid-cols-2"
                    emptyTitle="No live offers right now" emptyBody="This business hasn't published an offer yet. Check back soon!" />
                </div>
              </div>
              <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                <div className="card overflow-hidden">
                  <BusinessMap lat={m.lat} lng={m.lng} icon={m.catIcon} className="h-56 rounded-none border-0" />
                  <div className="grid grid-cols-2 gap-2.5 p-4">
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                      <Navigation size={13} />{" "}<Localized text={" Navigate"} /></a>
                    <a href={`tel:+91${m.phone}`} className="btn-outline btn-sm"><Phone size={13} />{" "}<Localized text={" Call store"} /></a>
                  </div>
                </div>
                <div className="card flex items-center gap-3 p-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Ticket size={18} /></span>
                  <div>
                    <p className="text-[18px] font-extrabold leading-none text-ink">{data.offers?.length || 0}</p>
                    <p className="text-[11.5px] font-bold text-muted"><Localized text={"offers live right now"} /></p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </CustomerShell>
  );
}
