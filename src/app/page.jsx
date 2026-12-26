"use client";

import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";

import { useEffect, useMemo, useRef, useState } from "react";

import Link from "next/link";

import { motion } from "framer-motion";

import { SlidersHorizontal, Store, ArrowRight, Clock, Zap, LocateFixed, MapPin } from "lucide-react";

import { CustomerShell, CityPicker } from "@/components/nav";

import { useApp } from "@/components/store";

import { api, useFetch, useDebounce } from "@/lib/client";

import { CatIcon, Modal, SearchBox, SectionHead, Toggle, CardSkeleton, RowSkeleton, EmptyState } from "@/components/ui";

import { OfferCard, OfferGrid, BusinessRow, DiscountBadge } from "@/components/offer";

import FeaturedCarousel from "@/components/carousel";

import MapExplorer from "@/components/map";

import { timeLeft } from "@/lib/constants";

import { useAuth } from "@/lib/client";



const SORTS = [

  { v: "new", label: "Newest" },

  { v: "popular", label: "Most popular" },

  { v: "discount", label: "Biggest discount" },

  { v: "expiring", label: "Expiring soon" },

  { v: "nearest", label: "Nearest first" },

];

const DTYPES = [

  { v: "", label: "Any type" },

  { v: "PERCENT", label: "% Off" },

  { v: "FLAT", label: "₹ Flat off" },

  { v: "BOGO", label: "Buy 1 Get 1" },

  { v: "COMBO", label: "Combo" },

];



function HScroll({ children }) {

  return <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">{children}</div>;

}



export default function HomePage() {

  const { city, location, requestLocation, locating, t } = useApp();

  const { user, loading: authLoading } = useAuth();

  const [q, setQ] = useState("");

  const dq = useDebounce(q);

  const [cat, setCat] = useState("all");

  const [sort, setSort] = useState("new");

  const [dtype, setDtype] = useState("");

  const [expiring, setExpiring] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);

  const more = useRef(null);
  const [page, setPage] = useState(1);

  const [accum, setAccum] = useState([]);



  const geo = location ? `&lat=${location.lat}&lng=${location.lng}` : "";

  const cats = useFetch("/categories");

  const featured = useFetch(`/offers?city=${city.slug}&featured=1&sort=featured&limit=8`, [city.slug]);

  const base = useFetch(`/offers?city=${city.slug}&sort=new&limit=48${geo}`, [city.slug, location?.lat]);

  const merch = useFetch(`/merchants?city=${city.slug}${geo}`, [city.slug, location?.lat]);



  const filterKey = `/offers?city=${city.slug}&category=${cat}&q=${encodeURIComponent(dq)}&sort=${sort}&dtype=${dtype}${expiring ? "&expiring=1" : ""}&limit=9${geo}`;
  const filteredPath = `${filterKey}&page=${page}`;
  const filtered = useFetch(filteredPath);
  const currentResults = filtered.dataPath === filteredPath ? filtered.data : null;



  useEffect(() => {

    const frame = requestAnimationFrame(() => { setPage(1); setAccum([]); });

    return () => cancelAnimationFrame(frame);

  }, [filterKey]);

  useEffect(() => {

    if (!currentResults?.offers) return;

    const frame = requestAnimationFrame(() => setAccum((prev) => (currentResults.page === 1 ? currentResults.offers : [...prev, ...currentResults.offers.filter((o) => !prev.some((p) => p.id === o.id))])));

    return () => cancelAnimationFrame(frame);

  }, [currentResults]);



  useEffect(() => {
    if (!more.current || !currentResults || filtered.loading || filtered.error || !window.IntersectionObserver) return;
    if (!accum.some(item => item.id === currentResults.offers.at(-1)?.id)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage(page + 1);
    });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [accum, currentResults, filtered.loading, filtered.error, page]);

  const loadMore = (filtered.error || (currentResults && page < currentResults.pages)) && (
    <div className="mt-5 text-center">
      <button ref={more} className="btn-outline" disabled={filtered.loading}
        onClick={() => filtered.error ? filtered.reload() : setPage(page + 1)}>
        {filtered.error ? "Try again" : `Load more offers (${Math.max(0, currentResults.total - accum.length)} left)`}
      </button>
    </div>
  );

  const bestDeals = useMemo(() => {

    const rows = [...(base.data?.offers || [])];

    const pct = (o) => (o.discountType === "PERCENT" ? o.discountValue : o.discountType === "FLAT" ? Math.min(90, o.discountValue / 50) : 50);

    return rows.sort((a, b) => pct(b) - pct(a)).slice(0, 4);

  }, [base.data]);

  const popular = useMemo(() => [...(base.data?.offers || [])].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || b.claimCount - a.claimCount).slice(0, 6), [base.data]);

  const recent = useMemo(() => (base.data?.offers || []).slice(0, 6), [base.data]);

  const expiringSoon = useMemo(() => [...(base.data?.offers || [])].sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt)).slice(0, 3), [base.data]);

  const topBusinesses = useMemo(() => (merch.data?.merchants || []).slice(0, 6), [merch.data]);



  const activeFilters = (dtype ? 1 : 0) + (expiring ? 1 : 0) + (sort !== "new" ? 1 : 0);

  const categories = cats.data?.categories || [];



  return (

    <CustomerShell>

      <section className="container-app market-intro pt-4 sm:pt-9">

        <div className="flex items-center justify-between gap-3">

          <div className="min-w-0">

            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary">{t("OfferA · Local marketplace")}</p>

            <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[38px]">

              {user?.name ? t("Good to see you, {name}.", { name: user.name.split(" ")[0] }) : t("Good finds in {city}.", { city: city.name })}

            </h1>

          </div>

          <button type="button" onClick={requestLocation} disabled={locating} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-3 text-[12px] font-bold text-ink transition-colors hover:border-primary/40 disabled:opacity-60" aria-label={location ? "Refresh nearby location" : "Find offers near me"}>

            <LocateFixed size={16} className="text-primary" />

            <span className="hidden sm:inline">{location ? <Localized text={"Near you"} /> : <Localized text={"Near me"} />}</span>

          </button>

        </div>

        <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted sm:text-[15px]">{t("Discover offers from shops and restaurants near you.")}</p>

        <div className="mt-4 flex items-center gap-2">

          <SearchBox value={q} onChange={setQ} placeholder="Search food, stays, shops…" className="min-w-0 flex-1" />

          <button onClick={() => setFilterOpen(true)} className="icon-btn relative shrink-0" aria-label={`Filters${activeFilters ? `, ${activeFilters} active` : ""}`}>

            <SlidersHorizontal size={17} />

            {activeFilters > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1 text-[10px] font-extrabold text-white">{activeFilters}</span>}

          </button>

        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-muted">

          <span><span className="font-extrabold tabular-nums text-ink">{base.data?.total ?? "…"}</span>{" "}<Localized text={" live offers"} /></span>

          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" />

          <span><span className="font-extrabold tabular-nums text-ink">{merch.data?.merchants?.length ?? "…"}</span>{" "}<Localized text={" local businesses"} /></span>

          {location && <><span aria-hidden="true" className="h-1 w-1 rounded-full bg-line" /><span className="inline-flex items-center gap-1"><MapPin size={12} className="text-primary" />{" "}<Localized text={" Near you"} /></span></>}

        </div>

        <div className="market-art" aria-hidden="true">
          <svg viewBox="0 0 400 160" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g stroke="#c6cff5" strokeWidth="1">
              <path d="M0 40H400M0 80H400M0 120H400M50 0V160M100 0V160M150 0V160M200 0V160M250 0V160M300 0V160M350 0V160"/>
            </g>
            <circle cx="200" cy="80" r="59" stroke="#a4b2ec" strokeWidth="1.5"/>
            <circle cx="200" cy="80" r="42" stroke="#a4b2ec" strokeWidth="1.5"/>
            <g transform="translate(200 80) rotate(-12)">
              <rect x="-47" y="-26" width="94" height="52" rx="10" fill="#3454d1"/>
              <path d="M-22 -22V22" stroke="#9baeff" strokeWidth="2" strokeDasharray="4 4"/>
              <path d="M-8 -8H29M-8 3H20M-8 14H9" stroke="white" strokeWidth="3" strokeLinecap="round"/>
            </g>
            <circle cx="249" cy="36" r="5" fill="#3454d1"/>
            <circle cx="151" cy="124" r="4" fill="#b56b4c"/>
          </svg>
        </div>

      </section>

      {/* CATEGORIES */}

      <section className="container-app mt-6">

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">

          <button aria-pressed={cat === "all"} onClick={() => setCat("all")} className={`chip ${cat === "all" ? "chip-active" : ""}`}>

            <Zap size={14} />{" "}<Localized text={" All"} /></button>

          {categories.map((c) => (

            <button key={c.id} aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)} className={`chip ${cat === c.slug ? "chip-active" : ""}`}>

              <CatIcon icon={c.icon} size={14} /> {t(c.name)}

            </button>

          ))}

          {cats.loading && Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-10 w-24 shrink-0 rounded-full" />)}

        </div>

      </section>



      {(cat !== "all" || dq || dtype || expiring || sort !== "new") && (

        <section className="container-app mt-6" aria-live="polite">

          {/* All offers */}

          <div id="offers" className="scroll-mt-nav">

            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">

              <div>

                <h2 className="section-title">{<Localized text={cat === "all" ? "All Offers" : categories.find(c => c.slug === cat)?.name || "Offers"} />}</h2>

                <p className="mt-0.5 text-[12.5px] text-muted">

                  {currentResults ? `${currentResults.total} offer${currentResults.total === 1 ? "" : "s"}` : <Localized text={"Loading…"} />}

                  {cat !== "all" && ` in ${categories.find((c) => c.slug === cat)?.name || cat}`}

                  {dq && ` matching “${dq}”`}

                </p>

              </div>

              <select value={sort} onChange={(e) => setSort(e.target.value)} className="input h-9 w-auto rounded-full px-3 text-[12.5px] font-bold">

                {SORTS.filter((s) => s.v !== "nearest" || location).map((s) => <option key={s.v} value={s.v}>{t(s.label)}</option>)}

              </select>

            </div>

            <OfferGrid offers={accum} loading={filtered.loading} skeletons={6}

              emptyTitle="No offers match your filters"

              emptyBody="Try clearing the search or choosing a different category."

              emptyAction={<button className="btn-outline btn-sm" onClick={() => { setQ(""); setCat("all"); setDtype(""); setExpiring(false); setSort("new"); }}>{<Localized text={"Clear all filters"} />}</button>} />

            {loadMore}

          </div>



        </section>

      )}

      {cat === "all" && !dq && !dtype && !expiring && sort === "new" && (

      <>

      {/* FEATURED CAROUSEL */}

      <section className="container-app mt-5 sm:mt-7">

        <FeaturedCarousel offers={featured.data?.offers} loading={featured.loading} />

      </section>



      <div className="container-app mt-5 lg:hidden">

        <Link href="/near" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><MapPin size={20} /></span>

          <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-ink">{t("Near Me")}</span><span className="block text-xs text-muted">{t("Explore nearby shops on the map")}</span></span>

          <ArrowRight size={17} className="shrink-0 text-primary" />

        </Link>

      </div>



      {/* TWO-COLUMN FEED + MAP */}

      <section className="container-app mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_370px]">

        <div className="min-w-0 space-y-10">

          {/* Best deals */}

          <div>

            <SectionHead title={t("Best Deals in {city}", { city: city.name })} sub="Biggest savings, verified by our team" />

            <OfferGrid offers={bestDeals} loading={base.loading} skeletons={4} cols="grid-cols-2"

              emptyTitle={city.active ? "No offers yet" : `We're launching in ${city.name} soon!`}

              emptyBody={city.active ? undefined : "Switch to Kolhapur to explore live offers, or check back shortly."} />

          </div>



          {/* Popular near you */}

          <div>

            <SectionHead title="Popular Near You" sub={location ? "Sorted by distance from you" : "Most claimed deals in your city"} href="/near" actionLabel="Open map" />

            {base.loading && !popular.length ? (

              <HScroll>{[1, 2, 3].map((i) => <div key={i} className="w-52 shrink-0 sm:w-60"><CardSkeleton /></div>)}</HScroll>

            ) : (

              <HScroll>

                {popular.map((o, i) => <div key={o.id} className="w-52 shrink-0 sm:w-60"><OfferCard offer={o} index={i} /></div>)}

              </HScroll>

            )}

          </div>



          {/* All offers */}

          <div id="offers" className="scroll-mt-nav">

            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">

              <div>

                <h2 className="section-title">{<Localized text={cat === "all" ? "All Offers" : categories.find(c => c.slug === cat)?.name || "Offers"} />}</h2>

                <p className="mt-0.5 text-[12.5px] text-muted">

                  {currentResults ? `${currentResults.total} offer${currentResults.total === 1 ? "" : "s"}` : <Localized text={"Loading…"} />}

                  {cat !== "all" && ` in ${categories.find((c) => c.slug === cat)?.name || cat}`}

                  {dq && ` matching “${dq}”`}

                </p>

              </div>

              <select value={sort} onChange={(e) => setSort(e.target.value)} className="input h-9 w-auto rounded-full px-3 text-[12.5px] font-bold">

                {SORTS.filter((s) => s.v !== "nearest" || location).map((s) => <option key={s.v} value={s.v}>{t(s.label)}</option>)}

              </select>

            </div>

            <OfferGrid offers={accum} loading={filtered.loading} skeletons={6}

              emptyTitle="No offers match your filters"

              emptyBody="Try clearing the search or choosing a different category."

              emptyAction={<button className="btn-outline btn-sm" onClick={() => { setQ(""); setCat("all"); setDtype(""); setExpiring(false); setSort("new"); }}>{<Localized text={"Clear all filters"} />}</button>} />

            {loadMore}

          </div>



          {/* Recently added */}

          <div>

            <SectionHead title="Recently Added" sub="Fresh from local businesses" />

            {base.loading && !recent.length ? (

              <HScroll>{[1, 2, 3].map((i) => <div key={i} className="w-52 shrink-0 sm:w-60"><CardSkeleton /></div>)}</HScroll>

            ) : (

              <HScroll>

                {recent.map((o, i) => <div key={o.id} className="w-52 shrink-0 sm:w-60"><OfferCard offer={o} index={i} /></div>)}

              </HScroll>

            )}

          </div>



          {/* Popular businesses */}

          <div>

            <SectionHead title="Popular Businesses" sub="Local favourites with live offers" href="/near" actionLabel="See all" />

            {merch.loading && !topBusinesses.length ? (

              <div className="grid gap-2.5 sm:grid-cols-2">{[1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)}</div>

            ) : topBusinesses.length ? (

              <div className="grid gap-2.5 sm:grid-cols-2">

                {topBusinesses.map((m, i) => <BusinessRow key={m.id} m={m} index={i} />)}

              </div>

            ) : (

              <EmptyState title="No businesses here yet" body="Be the first — list your business on OfferA." />

            )}

          </div>

        </div>



        {/* DESKTOP STICKY MAP */}

        <aside className="hidden lg:block">

          <div className="sticky top-24 space-y-4">

            <MapExplorer merchants={merch.data?.merchants || []} loading={merch.loading} categories={categories} heightClass="h-[400px]" />

            <div className="card p-4">

              <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink"><Clock size={14} className="text-rosex" />{<Localized text={"Expiring soon"} />}</p>

              <div className="mt-3 space-y-2.5">

                {expiringSoon.map((o) => (

                  <Link key={o.id} href={`/offer/${o.id}`} className="flex items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-paper">

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img {...imageProps(o.imageUrl, 48)} decoding="async" alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />

                    <div className="min-w-0 flex-1">

                      <p className="truncate text-[12px] font-bold text-ink">{o.title}</p>

                      <p className="text-[10.5px] font-bold text-rosex"><Localized text={timeLeft(o.expiresAt)} /></p>

                    </div>

                    <DiscountBadge offer={o} className="shrink-0 px-1.5 text-[9.5px]" />

                  </Link>

                ))}

                {!expiringSoon.length && <div className="skeleton h-12" />}

              </div>

            </div>

            {!authLoading && !user && <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-action to-action-deep p-5 text-white">

              <Store size={64} className="absolute -bottom-3 -right-3 opacity-15" />

              <p className="text-[15px] font-extrabold"><Localized text={"Own a business in "} />{" "}{city.name}?</p>

              <p className="mt-1 text-[12px] leading-relaxed text-white/80"><Localized text={"Publish offers to thousands of nearby customers. Free to start."} /></p>

              <Link href="/merchant" className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-4 text-[12.5px] font-extrabold text-primary transition hover:bg-primary-soft"><Localized text={"List your business "} />{" "}<ArrowRight size={13} />

              </Link>

            </div>}

          </div>

        </aside>

      </section>



      </>

      )}



      {/* FILTER SHEET */}

      <Modal open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter offers">

        <div className="space-y-5 p-5">

          <div>

            <p className="label"><Localized text={"Sort by"} /></p>

            <div className="flex flex-wrap gap-2">

              {SORTS.filter((s) => s.v !== "nearest" || location).map((s) => (

                <button key={s.v} onClick={() => setSort(s.v)} className={`chip h-9 text-[12px] ${sort === s.v ? "chip-active" : ""}`}>{t(s.label)}</button>

              ))}

            </div>

          </div>

          <div>

            <p className="label"><Localized text={"Deal type"} /></p>

            <div className="flex flex-wrap gap-2">

              {DTYPES.map((d) => (

                <button key={d.v} onClick={() => setDtype(d.v)} className={`chip h-9 text-[12px] ${dtype === d.v ? "chip-active" : ""}`}>{t(d.label)}</button>

              ))}

            </div>

          </div>

          <div className="flex items-center justify-between rounded-xl bg-paper px-4 py-3">

            <div>

              <p className="text-[13px] font-bold text-ink"><Localized text={"Ending within 5 days"} /></p>

              <p className="text-[11px] font-semibold text-muted"><Localized text={"Catch these offers before they end"} /></p>

            </div>

            <Toggle checked={expiring} onChange={setExpiring} />

          </div>

          <div className="flex gap-2.5">

            <button className="btn-outline flex-1" onClick={() => { setSort("new"); setDtype(""); setExpiring(false); }}>{<Localized text={"Reset"} />}</button>

            <button className="btn-primary flex-1" onClick={() => setFilterOpen(false)}>{<Localized text={"Show offers"} />}</button>

          </div>

        </div>

      </Modal>

    </CustomerShell>

  );

}

