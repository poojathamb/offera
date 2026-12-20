"use client";
import { Localized } from "@/components/localized";
import { useState } from "react";
import { LocateFixed, MapPin, Loader2 } from "lucide-react";
import { CustomerShell } from "@/components/nav";
import { useApp } from "@/components/store";
import { useFetch } from "@/lib/client";
import { SectionHead } from "@/components/ui";
import { OfferGrid } from "@/components/offer";
import MapExplorer from "@/components/map";

export default function NearPage() {
  const { city, location, locating, requestLocation } = useApp();
  const [cat] = useState("all");
  const geo = location ? `&lat=${location.lat}&lng=${location.lng}&sort=nearest` : "&sort=popular";
  const cats = useFetch("/categories");
  const merch = useFetch(`/merchants?city=${city.slug}${location ? `&lat=${location.lat}&lng=${location.lng}` : ""}`, [city.slug, location?.lat]);
  const offers = useFetch(`/offers?city=${city.slug}&category=${cat}&limit=12${geo}`, [city.slug, location?.lat]);

  return (
    <CustomerShell>
      <div className="container-app pt-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tight text-ink sm:text-[32px]">{<Localized text={"Near Me"} />}</h1>
            <p className="mt-1 text-[13.5px] text-muted"><Localized text={"Every participating business in "} />{" "}{city.name}<Localized text={", on one live map."} /></p>
          </div>
          <button onClick={requestLocation} className="btn-primary btn-sm">
            {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />}
            {location ? <Localized text={"Update my location"} /> : <Localized text={"Use my location"} />}
          </button>
        </div>

        {!location && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3">
            <MapPin size={18} className="shrink-0 text-primary" />
            <p className="text-[12.5px] font-semibold leading-snug text-ink"><Localized text={"Share your location to see distances and offers nearest to you — or keep exploring all of "} />{" "}{city.name}.
            </p>
          </div>
        )}

        <div className="mt-5">
          <MapExplorer
            merchants={merch.data?.merchants || []}
            loading={merch.loading}
            categories={cats.data?.categories || []}
            heightClass="h-[420px] sm:h-[520px]"
            title={`Businesses in ${city.name}`}
          />
        </div>

        <div className="mt-9">
          <SectionHead title={location ? "Offers nearest to you" : `Popular offers in ${city.name}`} sub={location ? "Distances measured from your location" : "Enable location for distance sorting"} />
          <OfferGrid offers={offers.data?.offers} loading={offers.loading} skeletons={6} cols="grid-cols-2 lg:grid-cols-4" />
        </div>
      </div>
    </CustomerShell>
  );
}
