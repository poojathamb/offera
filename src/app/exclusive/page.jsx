"use client";
import { Localized } from "@/components/localized";
import Link from "next/link";
import { motion } from "framer-motion";
import { Crown, BellRing, ArrowRight } from "lucide-react";
import { CustomerShell } from "@/components/nav";
import { useApp } from "@/components/store";
import { useFetch } from "@/lib/client";
import { SectionHead } from "@/components/ui";
import { OfferGrid } from "@/components/offer";
import FeaturedCarousel from "@/components/carousel";

export default function ExclusivePage() {
  const { city } = useApp();
  const featured = useFetch(`/offers?city=${city.slug}&featured=1&sort=featured&limit=8`, [city.slug]);
  const biggest = useFetch(`/offers?city=${city.slug}&sort=discount&limit=6`, [city.slug]);
  const ending = useFetch(`/offers?city=${city.slug}&sort=expiring&expiring=1&limit=6`, [city.slug]);

  return (
    <CustomerShell>
      <div className="container-app pt-7">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-action via-[#2458d3] to-action-deep p-6 text-white sm:p-8"
        >
          <Crown size={130} className="absolute -right-6 -top-8 opacity-10" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-surface/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] backdrop-blur">
            <Crown size={11} />{" "}<Localized text={" Curated by OfferA"} /></span>
          <h1 className="mt-3 text-[26px] font-extrabold tracking-tight sm:text-[34px]">{<Localized text={"Exclusive deals, handpicked weekly."} />}</h1>
          <p className="mt-1.5 max-w-lg text-[13.5px] leading-relaxed text-white/80"><Localized text={"Our team verifies every featured offer in "} />{" "}{city.name}{" "}<Localized text={" — the best discounts from businesses customers love."} /></p>
        </motion.div>

        <div className="mt-6">
          <FeaturedCarousel offers={featured.data?.offers} loading={featured.loading} />
        </div>

        <div className="mt-9">
          <SectionHead title="Featured this week" sub="Admin-curated placements from verified businesses" />
          <OfferGrid offers={featured.data?.offers} loading={featured.loading} skeletons={3} cols="grid-cols-2 lg:grid-cols-3" />
        </div>

        <div className="mt-9">
          <SectionHead title="Biggest discounts" sub="Maximum savings across the city" />
          <OfferGrid offers={biggest.data?.offers} loading={biggest.loading} skeletons={3} cols="grid-cols-2 lg:grid-cols-3" />
        </div>

        <div className="mt-9">
          <SectionHead title="Ending soon" sub="Last chance — these expire within days" />
          <OfferGrid offers={ending.data?.offers} loading={ending.loading} skeletons={3} cols="grid-cols-2 lg:grid-cols-3"
            emptyTitle="Nothing ending soon" emptyBody="All current offers have plenty of time left. Check back later!" />
        </div>

        <div className="card mt-9 flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary"><BellRing size={19} /></span>
            <div>
              <p className="text-[14px] font-bold text-ink"><Localized text={"Never miss an exclusive drop"} /></p>
              <p className="text-[12px] font-semibold text-muted"><Localized text={"Turn on featured-offer alerts in your notification preferences."} /></p>
            </div>
          </div>
          <Link href="/profile?tab=settings" className="btn-primary btn-sm shrink-0"><Localized text={"Manage alerts "} />{" "}<ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </CustomerShell>
  );
}
