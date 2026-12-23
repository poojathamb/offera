"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin, List, Map as MapIcon, LocateFixed, X, Navigation, BadgeCheck, Loader2 } from "lucide-react";
import { useApp } from "@/components/store";
import { CatIcon } from "@/components/ui";
import { BusinessRow } from "@/components/offer";
import { distanceKm, fmtKm } from "@/lib/constants";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#EDEEF4]">
      <div className="flex flex-col items-center gap-2 text-muted">
        <Loader2 className="animate-spin text-primary" size={22} />
        <span className="text-xs font-bold"><Localized text={"Loading map…"} /></span>
      </div>
    </div>
  ),
});

export function MapPicker({ value, onChange, center, className = "h-56" }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-line ${className}`}>
      <LeafletMap center={center} zoom={13} pickMode pickValue={value} onPick={onChange} />
    </div>
  );
}

export function BusinessMap({ lat, lng, name, icon = "Tag", className = "h-56" }) {
  const points = useMemo(() => [{ id: 1, lat, lng, icon }], [lat, lng, icon]);
  return (
    <div className={`overflow-hidden rounded-2xl border border-line ${className}`}>
      <LeafletMap center={{ lat, lng }} zoom={15} points={points} selectedId={1} />
    </div>
  );
}

export default function MapExplorer({
  merchants = [], loading, categories = [], heightClass = "h-[420px]",
  title, subtitle, compact = false,
}) {
  const { city, location, locating, requestLocation } = useApp();
  const [view, setView] = useState("map");
  const [cat, setCat] = useState("all");
  const [selectedId, setSelectedId] = useState(null);

  const filtered = useMemo(
    () => merchants.filter((m) => cat === "all" || m.category?.slug === cat),
    [merchants, cat]
  );
  const points = useMemo(
    () => filtered.map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, icon: m.category?.icon })),
    [filtered]
  );
  const selected = useMemo(() => {
    const m = filtered.find((x) => x.id === selectedId);
    if (!m) return null;
    return { ...m, distance: location ? distanceKm(location.lat, location.lng, m.lat, m.lng) : null };
  }, [filtered, selectedId, location]);

  const usedCats = useMemo(() => {
    const slugs = new Set(merchants.map((m) => m.category?.slug));
    return categories.filter((c) => slugs.has(c.slug));
  }, [merchants, categories]);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-bold text-ink">{title || `Explore ${city.name}`}</h3>
          <p className="text-[11.5px] font-semibold text-muted">
            {subtitle || `${filtered.length} businesses with live offers`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LocalizedElement as="button"
            onClick={requestLocation}
            className="icon-btn h-9 w-9"
            aria-label="Use my location"
            title="Use my location"
          >
            {locating ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} />}
          </LocalizedElement>
          <div className="flex rounded-full border border-line bg-paper p-0.5">
            <button
              onClick={() => setView("map")}
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] font-bold transition ${view === "map" ? "bg-action text-white shadow" : "text-muted hover:text-primary"}`}
            >
              <MapIcon size={13} />{" "}<Localized text={" Map"} /></button>
            <button
              onClick={() => setView("list")}
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] font-bold transition ${view === "list" ? "bg-action text-white shadow" : "text-muted hover:text-primary"}`}
            >
              <List size={13} />{" "}<Localized text={" List"} /></button>
          </div>
        </div>
      </div>

      <div className={`no-scrollbar flex gap-2 overflow-x-auto px-4 py-3 ${compact ? "" : "fade-edge-r"}`}>
        <button onClick={() => { setCat("all"); setSelectedId(null); }} className={`chip h-8 px-3 text-[12px] ${cat === "all" ? "chip-active" : ""}`}><Localized text={"All"} /></button>
        {usedCats.map((c) => (
          <button key={c.id} onClick={() => { setCat(c.slug); setSelectedId(null); }} className={`chip h-8 px-3 text-[12px] ${cat === c.slug ? "chip-active" : ""}`}>
            <CatIcon icon={c.icon} size={13} /> <Localized text={c.name} />
          </button>
        ))}
      </div>

      <div className={`relative ${heightClass}`}>
        {view === "map" ? (
          <>
            <LeafletMap
              center={{ lat: city.lat, lng: city.lng }}
              zoom={compact ? 12 : 13}
              points={points}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
              userLoc={location}
            />
            {loading && !merchants.length && (
              <div className="absolute inset-0 z-[500] flex items-center justify-center bg-surface/60 backdrop-blur-sm">
                <Loader2 className="animate-spin text-primary" size={24} />
              </div>
            )}
            <AnimatePresence>
              {selected && (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-x-3 bottom-3 z-[600]"
                >
                  <div className="card relative flex gap-3 p-3 shadow-[0_20px_50px_-16px_rgba(36,35,42,0.4)]">
                    <LocalizedElement as="button" onClick={() => setSelectedId(null)} className="absolute right-2 top-2 text-muted hover:text-ink" aria-label="Close preview">
                      <X size={14} />
                    </LocalizedElement>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img {...imageProps(selected.coverUrl, 80)} decoding="async" alt={selected.businessName} className="h-[76px] w-[76px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 pr-4 text-[13.5px] font-bold text-ink">
                        <span className="truncate">{selected.businessName}</span>
                        {selected.verified && <BadgeCheck size={14} className="shrink-0 text-primary" />}
                      </p>
                      <p className="mt-0.5 flex items-start gap-1 text-[11px] font-semibold leading-snug text-muted">
                        <MapPin size={11} className="mt-0.5 shrink-0" />
                        <span className="line-clamp-1">{selected.address}</span>
                      </p>
                      <p className="mt-1 text-[11px] font-extrabold text-primary">
                        {selected.activeOffers}{" "}<Localized text={" active offer"} />{selected.activeOffers === 1 ? "" : "s"}
                        {selected.distance != null && <span className="text-muted"> · {fmtKm(selected.distance)}{" "}<Localized text={" away"} /></span>}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Link href={`/business/${selected.id}`} className="btn-primary btn-sm h-8 flex-1 rounded-lg text-[12px]"><Localized text={"View offers"} /></Link>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-outline btn-sm h-8 flex-1 rounded-lg text-[12px]"
                        >
                          <Navigation size={12} />{" "}<Localized text={" Navigate"} /></a>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="h-full space-y-2 overflow-y-auto bg-paper/60 px-3 pb-3">
            {filtered.length === 0 && (
              <p className="py-10 text-center text-[13px] font-semibold text-muted"><Localized text={"No businesses in this category yet."} /></p>
            )}
            {filtered.map((m, i) => (
              <BusinessRow key={m.id} m={{ ...m, distanceKm: location ? distanceKm(location.lat, location.lng, m.lat, m.lng) : null }} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
