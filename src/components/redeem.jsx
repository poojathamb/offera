"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";
import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Loader2, Ticket, Store, CalendarDays, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Modal, Field } from "@/components/ui";
import { useApp } from "@/components/store";
import { api, useAuth } from "@/lib/client";
import { fmtDateTime } from "@/lib/constants";

export default function RedeemModal({ offer, open, onClose }) {
  const { profile, saveProfile, toast } = useApp();
  const { user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState("form");
  const [name, setName] = useState(user?.role === "CUSTOMER" ? user.name : profile?.name || "");
  const [phone, setPhone] = useState(user?.role === "CUSTOMER" ? user.phone : profile?.phone || "");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const close = () => {
    onClose();
    setTimeout(() => {
      setStep("form");
      setError("");
      setResult(null);
      setAccepted(false);
    }, 300);
  };

  const submit = async (e) => {
    e?.preventDefault();
    setError("");
    if (!user || user.role !== "CUSTOMER") {
      router.push(`/login?returnTo=${encodeURIComponent(`/offer/${offer.id}`)}`);
      return;
    }
    if (!accepted) return setError("Please accept the offer terms to continue.");
    setBusy(true);
    try {
      const j = await api("/claims", {
        method: "POST",
        body: { offerId: offer.id, acceptTerms: true },
      });
      saveProfile({ name: name.trim(), phone: phone.replace(/\D/g, "").slice(-10) });
      setResult(j);
      setStep("success");
      if (j.duplicate) toast("You already claimed this offer — here is your existing Claim ID.", "info");
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(result.claim.claimId);
      toast("Claim ID copied!");
    } catch {
      toast("Long-press the Claim ID to copy it.", "info");
    }
  };

  return (
    <Modal open={open} onClose={close} title={step === "form" ? "Redeem Offer" : null}>
      {step === "form" ? (
        <form onSubmit={submit} className="p-5">
          <div className="flex gap-3 rounded-2xl bg-paper p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...imageProps(offer.imageUrl, 64)} decoding="async" alt={offer.title} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{offer.merchant?.businessName}</p>
              <p className="mt-0.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-ink">{offer.title}</p>
            </div>
          </div>

          <p className="mt-4 text-[12.5px] font-semibold text-muted"><Localized text={"Sign in is required to keep your claim history secure. Show your Claim ID at the store."} /></p>

          <div className="mt-3 space-y-3.5">
            <Field label="Full Name">
              <input className="input" value={user?.name || name} readOnly autoComplete="name" />
            </Field>
            <Field label="Mobile Number">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">+91</span>
                <input
                  className="input pl-12"
                  value={user?.phone || phone}
                  readOnly
                  inputMode="numeric"
                  autoComplete="tel-national"
                />
              </div>
            </Field>
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2458D3]" />
              <span className="text-[12px] leading-relaxed text-muted"><Localized text={"I accept the offer's terms & conditions and understand the business will confirm my redemption at the store."} /></span>
            </label>
          </div>

          {error && <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}

          <button type="submit" className="btn-primary mt-4 w-full" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Ticket size={16} />}<Localized text={"Confirm & Claim Offer"} /></button>
        </form>
      ) : (
        result && (
          <div className="p-6 text-center">
            <div className="relative mx-auto h-20 w-20">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.05 }}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-mint text-white shadow-[0_16px_36px_-10px_rgba(32,164,119,0.6)]"
              >
                <Check size={36} strokeWidth={3} />
              </motion.span>
              {[...Array(6)].map((_, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  animate={{ opacity: 0, x: Math.cos((i * Math.PI) / 3) * 52, y: Math.sin((i * Math.PI) / 3) * 52, scale: 0.4 }}
                  transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
                  className={`absolute left-1/2 top-1/2 h-2 w-2 rounded-full ${i % 2 ? "bg-action" : "bg-bluex"}`}
                />
              ))}
            </div>
            <h3 className="mt-4 text-xl font-extrabold tracking-tight text-ink"><Localized text={"Offer Successfully Claimed!"} /></h3>
            <p className="mt-1 text-[12.5px] font-semibold text-muted"><Localized text={"Your claim is reserved and pending store confirmation."} /></p>

            <button onClick={copyId} className="mx-auto mt-4 flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft px-6 py-3 transition hover:border-primary">
              <span className="font-mono text-[22px] font-extrabold tracking-[0.15em] text-primary">{result.claim.claimId}</span>
              <Copy size={16} className="text-primary" />
            </button>

            <div className="mt-4 space-y-2 rounded-2xl bg-paper p-4 text-left">
              {[
                [Ticket, "Offer", result.offerTitle || offer.title],
                [Store, "Business", result.businessName || offer.merchant?.businessName],
                [UserRound, "Claimed by", result.claim.customerName],
                [CalendarDays, "Claim date", fmtDateTime(result.claim.claimedAt)],
              ].map(([I, k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-muted"><I size={12} /> {k}</span>
                  <span className="truncate text-[12px] font-bold text-ink">{v}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-left">
              <p className="text-[11.5px] font-extrabold uppercase tracking-wide text-blue-700"><Localized text={"How to use"} /></p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[12px] font-semibold leading-relaxed text-blue-800">
                <li><Localized text={"Visit "} />{" "}{result.businessName || offer.merchant?.businessName}{" "}<Localized text={" before the offer expires."} /></li>
                <li><Localized text={"Show this Claim ID at the billing counter."} /></li>
                <li><Localized text={"The merchant confirms it and your discount is applied."} /></li>
              </ol>
            </div>

            <div className="mt-4 flex gap-2.5">
              <Link href="/profile?tab=claims" className="btn-outline flex-1" onClick={close}>{<Localized text={"My Claims"} />}</Link>
              <button className="btn-primary flex-1" onClick={close}><Localized text={"Done"} /></button>
            </div>
          </div>
        )
      )}
    </Modal>
  );
}
