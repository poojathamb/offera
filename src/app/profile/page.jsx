"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";
import { AccountProfile } from "@/components/account-profile";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  UserRound, Ticket, Bookmark, Settings, Copy, Search, BellRing, ShieldCheck, FileText,
  Trash2, LogOut, ChevronRight, Store, Smartphone,
} from "lucide-react";
import { CustomerShell } from "@/components/nav";
import { useApp } from "@/components/store";
import { api, useAuth, useFetch } from "@/lib/client";
import { Modal, Toggle, StatusPill, EmptyState, RowSkeleton, PageLoader } from "@/components/ui";
import { OfferGrid } from "@/components/offer";
import { initials, fmtDateTime, CLAIM_STATUS } from "@/lib/constants";

function ClaimCard({ c, index }) {
  const { toast } = useApp();
  const copy = async () => {
    try { await navigator.clipboard.writeText(c.claimId); toast("Claim ID copied!"); } catch {}
  };
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.05, 0.3) }} className="card p-4">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...imageProps(c.offerImage, 64)} decoding="async" alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-1 text-[13.5px] font-bold text-ink">{c.offerTitle}</p>
            <StatusPill status={c.status} kind="claim" />
          </div>
          <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{c.businessName} · {fmtDateTime(c.claimedAt)}</p>
          <button onClick={copy} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/40 bg-primary-soft px-2.5 py-1 font-mono text-[12.5px] font-extrabold tracking-widest text-primary">
            {c.claimId} <Copy size={11} />
          </button>
        </div>
      </div>
      {c.status === "PENDING" && (
        <p className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-[11.5px] font-bold text-blue-700"><Localized text={"Show this Claim ID at "} />{" "}{c.businessName}{" "}<Localized text={" — the store will confirm your redemption."} /></p>
      )}
      {c.status === "REDEEMED" && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] font-bold text-emerald-700"><Localized text={"Redeemed on "} />{" "}{fmtDateTime(c.redeemedAt)}{" "}<Localized text={" — hope you loved it! 🎉"} /></p>
      )}
      {c.status === "REJECTED" && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[11.5px] font-bold text-rose-600"><Localized text={"Declined by store: "} />{" "}{c.rejectionReason || <Localized text={"contact the business for details"} />}
        </p>
      )}
    </motion.div>
  );
}

function ClaimsTab() {
  const { user, logout } = useAuth();
  const { data, loading, error } = useFetch(user?.role === "CUSTOMER" ? "/claims" : null, [user?.uid]);
  const claims = data?.claims;
  if (error) return <p role="alert">{error.message}</p>;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-semibold text-muted"><Localized text={"Claims are private and tied to your authenticated account."} /></p>
      </div>
      {loading && !claims ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <RowSkeleton key={i} />)}</div>
      ) : claims?.length ? (
        <div className="space-y-3">{claims.map((c, i) => <ClaimCard key={c.id} c={c} index={i} />)}</div>
      ) : (
        <EmptyState icon={Ticket} title="No claims yet" body="Claim your first offer and it will appear here." action={<Link href="/" className="btn-primary btn-sm">{<Localized text={"Browse offers"} />}</Link>} />
      )}
    </div>
  );
}

function SavedTab() {
  const { bookmarks, toggleBookmark } = useApp();
  const [offers, setOffers] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.allSettled(bookmarks.slice(0, 24).map((id) => api(`/offers/${id}`))).then((rs) => {
      if (alive) setOffers(rs.filter((r) => r.status === "fulfilled").map((r) => r.value.offer));
    });
    return () => { alive = false; };
  }, [bookmarks]);
  return offers == null ? (
    <div className="space-y-3">{[1, 2].map((i) => <RowSkeleton key={i} />)}</div>
  ) : offers.length ? (
    <div>
      <OfferGrid offers={offers} cols="grid-cols-2 lg:grid-cols-3" />
      {offers.length < bookmarks.length && (
        <p className="mt-3 text-[12px] font-semibold text-muted">
          {bookmarks.length - offers.length}{" "}<Localized text={" saved offer(s) are no longer available."} />{" "}
          <button className="font-bold text-primary" onClick={() => bookmarks.forEach((id) => { if (!offers.some((o) => o.id === id)) toggleBookmark(id); })}><Localized text={"Remove them"} /></button>
        </p>
      )}
    </div>
  ) : (
    <EmptyState icon={Bookmark} title="Nothing saved yet" body="Tap the bookmark on any offer to keep it here for later."
      action={<Link href="/" className="btn-primary btn-sm"><Localized text={"Explore offers"} /></Link>} />
  );
}

function SettingsTab() {
  const { saveProfile, prefs, savePrefs, theme, setTheme, toast } = useApp();
  const [delOpen, setDelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const enablePush = async () => {
    if (!("Notification" in window)) return toast("Push isn't supported on this device.", "info");
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      await api("/notifications", { method: "POST", body: { token: `web-${Date.now()}`, role: "CUSTOMER" } }).catch(() => {});
      toast("Push alerts enabled for this device.");
    } else toast("Push permission not granted — in-app alerts still work.", "info");
  };

  const deleteAccount = async () => {
    setBusy(true);
    try {
      await api("/users", { method: "POST", body: { action: "delete-account" } });
      saveProfile(null);
      try { localStorage.removeItem("dl_saved"); localStorage.removeItem("dl_prefs"); } catch {}
      toast("Your details were removed and claim records anonymised.", "info");
      setDelOpen(false);
      router.refresh();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const rows = [
    ["featured", "New featured offers", "Handpicked deals featured on the homepage"],
    ["campaigns", "City campaigns", "Festival weeks and city-wide promotions"],
    ["categories", "Saved category promotions", "Offers in categories you browse"],
    ["expiry", "Expiry reminders", "Nudges before your saved offers end"],
  ];

  return (
    <div className="space-y-5">
      <section className="card p-5" aria-labelledby="theme-heading">
        <h2 id="theme-heading" className="text-[14px] font-bold text-ink">{<Localized text={"Appearance"} />}</h2>
        <p className="mt-1 text-[12px] text-muted"><Localized text={"Choose how OfferA looks on this device."} /></p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {["light", "dark", "system"].map((option) => (
            <button key={option} type="button" aria-pressed={theme === option} onClick={() => setTheme(option)} className={`min-h-11 rounded-xl border px-2 text-[12px] font-bold capitalize transition-colors ${theme === option ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface text-muted hover:text-ink"}`}>
              {option}
            </button>
          ))}
        </div>
      </section>
      <div className="card p-5">
        <p className="flex items-center gap-2 text-[14px] font-bold text-ink"><BellRing size={15} className="text-primary" />{" "}<Localized text={" Notification Preferences"} /></p>
        <div className="mt-4 space-y-4">
          {rows.map(([k, title, sub]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-bold text-ink">{title}</p>
                <p className="text-[11.5px] font-semibold text-muted">{sub}</p>
              </div>
              <Toggle checked={!!prefs[k]} onChange={(v) => { savePrefs({ ...prefs, [k]: v }); toast(v ? "Alerts on." : "Alerts off.", "info"); }} />
            </div>
          ))}
        </div>
        <button onClick={enablePush} className="btn-outline btn-sm mt-5"><Smartphone size={13} />{" "}<Localized text={" Enable push on this device"} /></button>
        <p className="mt-2 text-[11px] leading-relaxed text-muted"><Localized text={"Push alerts only after you grant permission. We never blast every new offer to everyone."} /></p>
      </div>

      <div className="card divide-y divide-line">
        {[
          [ShieldCheck, "Privacy Policy", "/privacy"],
          [FileText, "Terms and Conditions", "/terms"],
          [Store, "OfferA for Business", "/merchant"],
        ].map(([I, label, href]) => (
          <Link key={label} href={href} className="flex items-center gap-3 px-5 py-4 transition hover:bg-paper">
            <I size={16} className="text-primary" />
            <span className="text-[13.5px] font-bold text-ink">{label}</span>
            <ChevronRight size={15} className="ml-auto text-muted" />
          </Link>
        ))}
      </div>

      <div className="card space-y-3 p-5">
        <button
          onClick={async () => { if (!(await logout())) { toast("Sign-out failed. Please try again.", "error"); return; } saveProfile(null); toast("You have been signed out.", "info"); router.push("/"); }}
          className="btn-outline w-full"
        >
          <LogOut size={15} />{" "}<Localized text={" Logout"} /></button>
        <button onClick={() => setDelOpen(true)} className="btn-danger w-full rounded-full">
          <Trash2 size={15} />{" "}<Localized text={" Delete Account"} /></button>
        <p className="text-[11px] leading-relaxed text-muted"><Localized text={"Deleting removes your profile from this device and anonymises your claim records. Merchants keep anonymous transaction records as required."} /></p>
      </div>

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Delete account?">
        <div className="space-y-3.5 p-5">
          <p className="text-[13px] leading-relaxed text-muted"><Localized text={"This permanently anonymises every claim linked to your account. This cannot be undone."} /></p>
          <div className="flex gap-2.5">
            <button className="btn-outline flex-1" onClick={() => setDelOpen(false)}>{<Localized text={"Cancel"} />}</button>
            <button className="btn-danger h-11 flex-1 rounded-full" onClick={deleteAccount} disabled={busy}>{busy ? <Localized text={"Deleting…"} /> : <Localized text={"Delete forever"} />}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ProfileInner() {
  const sp = useSearchParams();
  const { bookmarks } = useApp();
  const { user } = useAuth();
  const [tab, setTab] = useState(sp.get("tab") || "claims");
  const tabs = [
    { v: "claims", label: "My Claims", icon: Ticket },
    { v: "saved", label: `Saved (${bookmarks.length})`, icon: Bookmark },
    { v: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="container-app max-w-3xl pt-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-action to-action-deep p-6 text-white">
        <UserRound size={120} className="absolute -right-5 -top-6 opacity-10" />
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface/15 text-xl font-extrabold backdrop-blur">
            {user ? initials(user.name) : <UserRound size={26} />}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-extrabold tracking-tight">{user?.name || <Localized text={"Customer"} />}</h1>
            <p className="text-[12.5px] font-bold text-white/75">{user?.phone ? `+91 ${user.phone}` : ""}</p>
          </div>
          <AccountProfile user={user} pencil />
        </div>
      </motion.div>

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.v} onClick={() => setTab(t.v)} className={`chip ${tab === t.v ? "chip-active" : ""}`}>
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "claims" && <ClaimsTab />}
        {tab === "saved" && <SavedTab />}
        {tab === "settings" && <SettingsTab />}
      </div>


    </div>
  );
}

export default function ProfilePage() {
  return (
    <CustomerShell>
      <Suspense fallback={<PageLoader />}>
        <ProfileInner />
      </Suspense>
    </CustomerShell>
  );
}
