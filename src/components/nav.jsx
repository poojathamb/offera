"use client";
import { AccountProfile } from "@/components/account-profile";
import { useEffect, useRef, useState } from "react";
import { VisitControls } from "./visit-sharing";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, MapPin, ChevronDown, UserRound, Home, Crown, Check, Store, LayoutDashboard, LogOut, Sparkles, TicketPercent, Megaphone, Info } from "lucide-react";
import { useApp } from "@/components/store";
import { Logo, Modal, ThemeControl } from "@/components/ui";
import { api, readLS, writeLS, useAuth } from "@/lib/client";

function timeAgo(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const TYPE_ICON = { OFFER: TicketPercent, CLAIM: Sparkles, SYSTEM: Megaphone, INFO: Info };

export function NotificationBell({ scope = "customer", align = "right" }) {
  const { city } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(() => readLS("dl_read_notifs", []));
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  const unread = scope === "customer" ? items.filter((n) => !readIds.includes(n.id)).length : items.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const path = scope === "customer" ? `/notifications?cityId=${city.id || ""}` : "/notifications";
    api(path)
      .then(async (j) => {
        setItems(j.notifications || []);
        if (scope === "customer") {
          const ids = [...new Set([...readIds, ...(j.notifications || []).map((n) => n.id)])].slice(-200);
          setReadIds(ids);
          writeLS("dl_read_notifs", ids);
        } else if ((j.notifications || []).some((n) => !n.read)) {
          await api("/notifications", { method: "PATCH", body: { all: true } }).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, city.id]);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // lightweight badge refresh
  useEffect(() => {
    const path = scope === "customer" ? `/notifications?cityId=${city.id || ""}` : "/notifications";
    api(path).then((j) => setItems(j.notifications || [])).catch(() => {});
  }, [city.id, scope]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => { if (!open) setLoading(true); setOpen(!open); }} className="icon-btn" aria-label="Notifications">
        <Bell size={17} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rosex px-1 text-[9px] font-extrabold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={`fixed inset-x-3 top-[68px] z-[110] sm:absolute sm:inset-x-auto sm:top-12 ${align === "right" ? "sm:right-0" : "sm:left-0"} sm:w-[360px]`}
          >
            <div className="card overflow-hidden shadow-[0_24px_60px_-20px_rgba(36,35,42,0.35)]">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-[13.5px] font-bold">Notifications</p>
                <span className="text-[11px] font-bold text-muted">{items.length} recent</span>
              </div>
              <div className="max-h-[380px] overflow-y-auto">
                {loading && <p className="px-4 py-8 text-center text-[12.5px] font-semibold text-muted">Loading…</p>}
                {!loading && items.length === 0 && (
                  <p className="px-4 py-10 text-center text-[12.5px] font-semibold text-muted">All caught up.</p>
                )}
                {items.map((n) => {
                  const I = TYPE_ICON[n.type] || Info;
                  return (
                    <div key={n.id} className="flex gap-3 border-b border-line/60 px-4 py-3 last:border-0 hover:bg-paper/70">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                        <I size={14} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold leading-snug text-ink">{n.title}</p>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{n.body}</p>
                        <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted/70">{timeAgo(n.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function CityPicker({ compact = false }) {
  const { cities, city, setCity, toast } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Choose city, currently ${city.name}`} className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-bold text-ink transition-colors hover:border-primary/40 ${compact ? "border-transparent bg-transparent px-1 sm:border-line sm:bg-surface sm:px-3" : ""}`}>
        <MapPin size={15} className="text-primary" />
        <span className={compact ? "max-w-[62px] truncate sm:max-w-none" : ""}>{city.name}</span>
        <ChevronDown size={14} className="text-muted" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Choose your city">
        <div className="p-3">
          {cities.map((c) => (
            <button
              key={c.id}
              disabled={!c.active}
              onClick={() => {
                setCity(c.slug);
                setOpen(false);
                toast(`Now showing offers in ${c.name}.`);
              }}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-3 text-left transition hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60 ${c.slug === city.slug ? "bg-primary-soft" : ""}`}
            >
              <span className="flex items-center gap-2.5">
                <MapPin size={16} className={c.slug === city.slug ? "text-primary" : "text-muted"} />
                <span>
                  <span className="block text-[14px] font-bold text-ink">{c.name}</span>
                  <span className="block text-[11px] font-semibold text-muted">{c.state}</span>
                </span>
              </span>
              {c.slug === city.slug ? (
                <Check size={17} className="text-primary" />
              ) : !c.active ? (
                <span className="pill border-blue-200 bg-blue-50 text-blue-700">Coming soon</span>
              ) : null}
            </button>
          ))}
          <p className="px-3.5 pb-2 pt-3 text-[11px] leading-relaxed text-muted">
            OfferA is live in Kolhapur, Sangli and Pune — with more Tier 2 & 3 cities launching soon.
          </p>
        </div>
      </Modal>
    </>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const role = loading ? null : user?.role || null;
  const portalRole = role === "MERCHANT" || role === "ADMIN";
  const dashboardHref = role === "ADMIN" ? "/admin" : "/merchant";
  const dashboardLabel = role === "ADMIN" ? "Admin dashboard" : "Merchant dashboard";
  const links = [
    { href: "/", label: "Home" },
    { href: "/near", label: "Near Me" },
    { href: "/exclusive", label: "Exclusive" },
  ];
  const { toast } = useApp();
  const signOut = async () => {
    if (!(await logout())) return toast("Sign-out failed. Please try again.", "error");
    router.replace("/");
  };
  return (
    <header className="pt-safe sticky top-0 z-[100] border-b border-line bg-surface/85 backdrop-blur-lg">
      <div className="container-app flex h-14 items-center justify-between gap-1 sm:h-16 sm:gap-2">
        <div className="flex items-center gap-8">
          <Logo />
          {!loading && !portalRole && (
            <nav className="hidden items-center gap-1 md:flex">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className={`nav-link ${pathname === l.href ? "nav-link-active" : ""}`}>
                  {l.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          {!loading && !portalRole && <CityPicker compact />}
          {!loading && <NotificationBell scope={role === "MERCHANT" || role === "ADMIN" ? "server" : "customer"} />}
          {!loading && <ThemeControl />}
          {!loading && portalRole ? (
            <>
              <Link href={dashboardHref} aria-label={dashboardLabel} className="btn-primary btn-sm">
                <LayoutDashboard size={14} /><span className="hidden sm:inline">{dashboardLabel}</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="icon-btn md:hidden"
                aria-label="Logout"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
              <button type="button" onClick={signOut} className="btn-outline btn-sm hidden md:inline-flex"><LogOut size={14} /> Logout</button>
            </>
          ) : !loading && role === "CUSTOMER" ? (
            <>
              <Link href="/profile" className="btn-outline btn-sm hidden md:inline-flex">
                <UserRound size={14} /> My Profile
              </Link>
              <button type="button" onClick={signOut} className="icon-btn md:hidden" aria-label="Logout" title="Logout">
                <LogOut size={16} />
              </button>
              <button type="button" onClick={signOut} className="btn-outline btn-sm hidden md:inline-flex">
                <LogOut size={14} /> Logout
              </button>
            </>
          ) : !loading && !user ? (
            <>
              <Link href="/login" className="btn-outline btn-sm hidden md:inline-flex">
                <UserRound size={14} /> Customer login
              </Link>
              <Link href="/merchant/register" aria-label="List your business" className="btn-primary btn-sm h-9 w-9 px-0 lg:h-auto lg:w-auto lg:px-3">
                <Store size={14} /><span className="hidden lg:inline">List your business</span>
              </Link>
            </>
          ) : null}
          {!loading && user && <AccountProfile user={user} />}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  if (loading || user?.role === "MERCHANT" || user?.role === "ADMIN") return null;
  const items = [
    { href: "/", label: "Home", icon: Home },
    { href: "/near", label: "Near Me", icon: MapPin },
    { href: "/exclusive", label: "Exclusive", icon: Crown },
    { href: "/profile", label: user?.role === "CUSTOMER" ? "My Profile" : "Profile", icon: UserRound },
  ];
  return (
    <nav aria-label="Customer navigation" className="fixed inset-x-0 bottom-0 z-[100] border-t border-line bg-surface/95 pb-safe backdrop-blur-lg md:hidden">
      <div className="grid min-h-[64px] grid-cols-4">
        {items.map((it) => {
          const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
          const I = it.icon;
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined} className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 touch-manipulation">
              {active && (
                <motion.span layoutId="tab-pill" className="absolute top-0 h-0.5 w-8 rounded-full bg-action" transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <I size={20} className={active ? "text-primary" : "text-muted"} strokeWidth={active ? 2.4 : 2} />
              <span className={`text-[10px] font-bold ${active ? "text-primary" : "text-muted"}`}>{it.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

const LOCATION_PROMPT_KEY = "offera_location_prompt_seen";

function LocationPrompt() {
  const { requestLocation, location, locating } = useApp();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation || readLS(LOCATION_PROMPT_KEY, false)) return;
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  function dismiss() {
    writeLS(LOCATION_PROMPT_KEY, true);
    setOpen(false);
  }

  return (
    <Modal open={open && !location && !locating} onClose={dismiss} title="Find offers near you">
      <div className="p-5">
        <p className="text-sm leading-relaxed text-muted">
          OfferA can use your current location once to show distances to nearby shops.
          You can also browse by city and choose Near Me later.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" className="btn-primary" onClick={() => { dismiss(); requestLocation(); }}>
            <MapPin size={16} /> Turn on location
          </button>
          <button type="button" className="btn-outline" onClick={dismiss}>Maybe later</button>
        </div>
      </div>
    </Modal>
  );
}

export function CustomerShell({ children, shop, visit }) {
  return (
    <div className="min-h-dvh">
      <TopNav />
      <VisitControls shop={shop} visit={visit} />
      <main className="pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-14">{children}</main>
      <footer className="hidden border-t border-line bg-surface py-8 md:block">
        <div className="container-app flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <p className="text-[12px] font-semibold text-muted">Discover amazing offers around you. Made for Kolhapur & beyond.</p>
          <div className="flex gap-5 text-[12.5px] font-bold text-muted">
            <Link href="/merchant" className="hover:text-primary">For Business</Link>
            <Link href="/privacy" className="hover:text-primary">Privacy</Link>
            <Link href="/terms" className="hover:text-primary">Terms</Link>
          </div>
        </div>
      </footer>
      <BottomNav />
      <LocationPrompt />
    </div>
  );
}
