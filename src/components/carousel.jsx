"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, BadgeCheck, Clock, ArrowRight } from "lucide-react";
import Link from "next/link";
import { BookmarkButton } from "@/components/offer";
import { discountLabel, timeLeft } from "@/lib/constants";

const variants = {
  enter: (dir) => ({ x: dir > 0 ? "55%" : "-55%", opacity: 0.35, scale: 1.02 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (dir) => ({ x: dir > 0 ? "-45%" : "45%", opacity: 0, scale: 0.99 }),
};

export default function FeaturedCarousel({ offers, loading }) {
  const [[index, dir], setIndex] = useState([0, 0]);
  const pausedUntil = useRef(0);
  const hovering = useRef(false);
  const count = offers?.length || 0;

  const go = useCallback((next, d) => {
    pausedUntil.current = Date.now() + 9000;
    setIndex([((next % count) + count) % count, d]);
  }, [count]);

  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => {
      if (hovering.current || Date.now() < pausedUntil.current) return;
      setIndex(([i]) => [(i + 1) % count, 1]);
    }, 5200);
    return () => clearInterval(t);
  }, [count]);

  if (loading && !count) return <div className="skeleton h-[260px] rounded-3xl sm:h-[340px] lg:h-[400px]" />;
  if (!count) return null;
  const offer = offers[Math.min(index, count - 1)];

  return (
    <div
      className="relative h-[260px] overflow-hidden rounded-3xl bg-[#142033] shadow-[0_24px_60px_-24px_rgba(32,33,39,0.18)] sm:h-[340px] lg:h-[400px]"
      onMouseEnter={() => (hovering.current = true)}
      onMouseLeave={() => (hovering.current = false)}
    >
      <AnimatePresence initial={false} custom={dir} mode="popLayout">
        <motion.div
          key={offer.id}
          custom={dir}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ x: { type: "spring", stiffness: 240, damping: 30 }, opacity: { duration: 0.4 } }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.16}
          onDragEnd={(_, info) => {
            if (info.offset.x < -70) go(index + 1, 1);
            else if (info.offset.x > 70) go(index - 1, -1);
          }}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...imageProps(offer.imageUrl, 1200, "(max-width: 768px) 100vw, 800px")} fetchPriority={index === 0 ? "high" : "auto"} loading="eager" decoding="async" alt={offer.title} className="pointer-events-none h-full w-full object-cover" draggable={false} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171923]/95 via-[#171923]/35 to-[#171923]/10" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#171923]/50 via-transparent to-transparent" />

          <div className="absolute right-4 top-4 flex items-center gap-2">
            <span className="rounded-full border border-white/25 bg-surface/15 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-widest text-white backdrop-blur"><Localized text={"Featured"} /></span>
            <BookmarkButton id={offer.id} className="bg-surface/20 text-white backdrop-blur hover:text-white" />
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-white/85">
              {offer.merchant?.businessName}
              {offer.merchant?.verified && <BadgeCheck size={14} className="text-white" />}
              <span className="text-white/50">· {offer.merchant?.areaName || offer.city?.name}</span>
            </p>
            <h2 className="mt-1.5 max-w-xl text-[22px] font-extrabold leading-tight tracking-tight text-white sm:text-[32px]">
              {offer.title}
            </h2>
            <p className="mt-1.5 hidden max-w-lg text-[13px] leading-relaxed text-white/70 sm:line-clamp-1">
              {offer.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <span className="rounded-xl bg-action px-3 py-1.5 text-[13px] font-extrabold text-white shadow-lg sm:text-[15px]">
                <Localized text={discountLabel(offer)} />
              </span>
              <span className="flex items-center gap-1.5 rounded-full border border-white/20 bg-surface/10 px-3 py-1.5 text-[11.5px] font-bold text-white/90 backdrop-blur">
                <Clock size={12} /> <Localized text={timeLeft(offer.expiresAt)} />
              </span>
              <Link
                href={`/offer/${offer.id}`}
                className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-5 text-[13px] font-extrabold text-primary transition hover:bg-primary-soft active:scale-95 sm:h-11"
              ><Localized text={"View Offer "} />{" "}<ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {count > 1 && (
        <>
          <LocalizedElement as="button"
            onClick={() => go(index - 1, -1)}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-surface/15 text-white backdrop-blur transition hover:bg-surface/30 md:flex"
          >
            <ChevronLeft size={18} />
          </LocalizedElement>
          <LocalizedElement as="button"
            onClick={() => go(index + 1, 1)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-surface/15 text-white backdrop-blur transition hover:bg-surface/30 md:flex"
          >
            <ChevronRight size={18} />
          </LocalizedElement>
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-3.5 sm:left-auto sm:right-8 sm:translate-x-0">
            {offers.map((o, i) => (
              <button
                key={o.id}
                onClick={() => go(i, i > index ? 1 : -1)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${i === index ? "w-6 bg-surface" : "w-1.5 bg-surface/45 hover:bg-surface/70"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
