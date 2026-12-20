"use client";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import {
  X, Hotel, UtensilsCrossed, ShoppingBag, Shirt, Smartphone, Sparkles, Dumbbell, HeartPulse,
  GraduationCap, Car, Clapperboard, Plane, Tag, Search, ChevronLeft, ChevronRight, Inbox, Loader2, Sun, Moon, Monitor,
} from "lucide-react";
import Link from "next/link";
import { OfferALogo } from "@/components/OfferALogo";
import { OFFER_STATUS, CLAIM_STATUS, MERCHANT_STATUS } from "@/lib/constants";
import { useApp } from "@/components/store";

export const ICONS = { Hotel, UtensilsCrossed, ShoppingBag, Shirt, Smartphone, Sparkles, Dumbbell, HeartPulse, GraduationCap, Car, Clapperboard, Plane, Tag };

export function CatIcon({ icon, size = 16, className }) {
  const I = ICONS[icon] || Tag;
  return <I size={size} className={className} />;
}

export function Logo({ light = false, small = false }) {
  return <OfferALogo light={light} small={small} />;
}

export function ThemeControl({ className = "" }) {
  const { theme, setTheme } = useApp();
  const choices = ["light", "dark", "system"];
  const nextTheme = choices[(choices.indexOf(theme) + 1) % choices.length];
  const Icon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  return (
    <button type="button" className={`icon-btn ${className}`} onClick={() => setTheme(nextTheme)} aria-label={`Theme: ${theme}. Switch to ${nextTheme} theme.`} title={`Theme: ${theme}`}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}

export function LanguageSelector({ className = "" }) {
  const { language, setLanguage } = useApp();
  return <label className={`inline-flex items-center gap-1.5 ${className}`}><span className="sr-only">{<Localized text={"Language"} />}</span><LocalizedElement as="select" aria-label="Language" value={language || "en"} onChange={(e) => setLanguage(e.target.value)} className="h-10 max-w-[92px] rounded-full border border-line bg-surface px-2 text-xs font-bold text-ink focus:outline-none focus:ring-2 focus:ring-primary/30"><option value="en"><Localized text={"English"} /></option><option value="mr">मराठी</option><option value="hi">हिन्दी</option></LocalizedElement></label>;
}

export function Modal({ open, onClose, children, title, wide = false, tall = false }) {
  const { t } = useApp();
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    const focusable = () => [...(dialogRef.current?.querySelectorAll('a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || [])];
    requestAnimationFrame(() => (focusable()[0] || dialogRef.current)?.focus());
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        closeRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        dialogRef.current?.focus();
      } else if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault();
        items[0].focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={dialogRef}
          className="isolate fixed inset-0 z-[120] flex items-end justify-center overflow-y-auto overscroll-contain p-0 pt-safe sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          tabIndex={-1}
        >
          <LocalizedElement as="button" type="button" className="absolute inset-0 z-0 cursor-default bg-ink/45 backdrop-blur-[3px]" onClick={onClose} aria-label="Close dialog" tabIndex={-1} />
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={`relative z-10 my-auto flex w-full min-w-0 shrink flex-col overflow-hidden rounded-t-3xl bg-surface pb-safe shadow-2xl sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"} ${tall ? "max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[92dvh]" : "max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[88dvh]"}`}
          >
            {title != null && (
              <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
                <h3 id={titleId} className="text-[15px] font-bold text-ink">{t(title)}</h3>
                <LocalizedElement as="button" onClick={onClose} className="icon-btn h-8 w-8 border-0 bg-paper" aria-label="Close">
                  <X size={16} />
                </LocalizedElement>
              </div>
            )}
            <div className="min-h-0 overflow-y-auto overscroll-contain [overflow-wrap:anywhere]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, body, confirmLabel = "Confirm", danger = false, busy = false, children }) {
  const { t } = useApp();
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="p-5">
        {body && <p className="text-sm leading-relaxed text-muted">{t(body)}</p>}
        {children}
        <div className="mt-5 flex gap-2.5">
          <button className="btn-outline flex-1" onClick={onClose}>{<Localized text={"Cancel"} />}</button>
          <button className={`${danger ? "btn-danger h-11 flex-1 rounded-full" : "btn-primary flex-1"}`} onClick={onConfirm} disabled={busy}>
            {busy && <Loader2 size={15} className="animate-spin" />} {t(confirmLabel)}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function Field({ label, children, hint, error }) {
  const { t } = useApp();
  return (
    <div>
      {label && <label className="label">{t(label)}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-[11px] text-muted">{t(hint)}</p>}
      {error && <p className="mt-1 text-[11px] font-semibold text-rosex">{t(error)}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex cursor-pointer items-center gap-3"
      aria-pressed={checked}
    >
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${checked ? "bg-action" : "bg-[#DDDDE5]"}`}>
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow ${checked ? "left-[22px]" : "left-0.5"}`}
        />
      </span>
      {label && <span className="text-sm font-semibold text-ink">{label}</span>}
    </button>
  );
}

export function StatusPill({ status, kind = "offer" }) {
  const { t } = useApp();
  const map = kind === "claim" ? CLAIM_STATUS : kind === "merchant" ? MERCHANT_STATUS : OFFER_STATUS;
  const s = map[status] || { label: status, cls: "bg-slate-100 text-slate-600 border-slate-200" };
  return <span className={`pill ${s.cls}`}>{t(s.label)}</span>;
}

export function EmptyState({ icon: Icon = Inbox, title, body, action }) {
  const { t } = useApp();
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Icon size={24} />
      </span>
      <h3 className="text-[15px] font-bold text-ink">{t(title)}</h3>
      {body && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">{t(body)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className = "" }) {
  return <Loader2 size={18} className={`animate-spin text-primary ${className}`} />;
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="h-7 w-7" />
        <p className="text-[13px] font-semibold text-muted"><Localized text={"Loading…"} /></p>
      </div>
    </div>
  );
}

export function SectionHead({ title, sub, href, actionLabel = "View all" }) {
  const { t } = useApp();
  return (
    <div className="mb-3.5 flex items-end justify-between gap-3">
      <div>
        <h2 className="section-title">{t(title)}</h2>
        {sub && <p className="mt-0.5 text-[12.5px] text-muted">{t(sub)}</p>}
      </div>
      {href && (
        <Link href={href} className="flex shrink-0 items-center gap-0.5 text-[13px] font-bold text-primary hover:text-primary-deep">
          {t(actionLabel)} <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = "primary" }) {
  const { t } = useApp();
  const tones = {
    primary: "bg-primary-soft text-primary",
    mint: "bg-emerald-50 text-mint",
    blue: "bg-blue-50 text-blue-600",
    rose: "bg-rose-50 text-rosex",
    sky: "bg-sky-50 text-skyx",
  };
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] font-bold uppercase tracking-wide text-muted">{t(label)}</p>
        {Icon && <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={15} /></span>}
      </div>
      <p className="mt-1.5 text-[26px] font-extrabold leading-none tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-1.5 text-[11.5px] font-semibold text-muted">{t(sub)}</p>}
    </div>
  );
}

export function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <LocalizedElement as="button" className="icon-btn h-9 w-9 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <ChevronLeft size={16} />
      </LocalizedElement>
      <span className="text-[13px] font-bold text-muted"><Localized text={"Page "} />{" "}{page}{" "}<Localized text={" of "} />{" "}{pages}</span>
      <LocalizedElement as="button" className="icon-btn h-9 w-9 disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
        <ChevronRight size={16} />
      </LocalizedElement>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, autoFocus, className = "" }) {
  const { t } = useApp();
  const inputId = useId();
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={inputId} className="sr-only"><Localized text={"Search local offers"} /></label>
      <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input
        id={inputId}
        name="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t(placeholder)}
        autoFocus={autoFocus}
        className="input h-12 rounded-full pl-11 pr-10"
        type="search"
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <LocalizedElement as="button" onClick={() => onChange("")} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label="Clear search">
          <X size={15} />
        </LocalizedElement>
      )}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2 p-3">
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-3 w-2/3" />
      </div>
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div className="card flex items-center gap-3 p-3">
      <div className="skeleton h-14 w-14 shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-3 w-1/2" />
      </div>
    </div>
  );
}
