"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Send, Upload } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";
import { Field } from "@/components/ui";
import { OfferCard } from "@/components/offer";
import { discountLabel } from "@/lib/constants";

const day = (date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date(date));
const endOfDay = (date) => date + "T23:59:59.999+05:30";

export function ImageUpload({ value, onChange, label = "Offer image" }) {
  const { toast } = useApp();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const j = await api("/uploads", { method: "POST", formData: fd });
      onChange(j.url);
      toast("Image uploaded.");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Field label={label}>
      <div className="flex gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} className="relative flex h-20 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-paper transition hover:border-primary/50">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={20} className="text-muted" />
          )}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-surface/70"><Loader2 size={16} className="animate-spin text-primary" /></span>}
        </button>
        <div className="flex-1 space-y-2">
          <input className="input h-10 text-[12px]" placeholder="Paste image URL or upload →" value={value || ""} onChange={(e) => onChange(e.target.value)} />
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-outline btn-sm h-8 text-[11.5px]" disabled={busy}>
            <Upload size={12} /> Upload JPG/PNG (≤3MB)
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
    </Field>
  );
}

export default function OfferForm({ merchant, initial, onSaved }) {
  const { toast } = useApp();
  const { data } = useFetch("/merchants/me");
  const business = data?.merchant || merchant || initial?.merchant;
  const photosInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [today] = useState(() => day(Date.now()));
  const [f, setF] = useState(() => ({
    title: initial?.title || "",
    description: initial?.description || "",
    discountType: initial?.discountType || "PERCENT",
    discountValue: initial?.discountValue ?? 20,
    photos: initial?.photos?.length ? initial.photos : initial?.imageUrl ? [initial.imageUrl] : [],
    terms: initial?.terms ?? "Present your Claim ID at the billing counter.\nCannot be combined with other offers.\nValid on all days unless mentioned.",
    startsAt: day(initial?.startsAt || Date.now()),
    expiresAt: day(initial?.expiresAt || Date.now() + 14 * 86400000),
    maxClaims: initial?.maxClaims ?? 100,
    maxPerPhone: initial?.maxPerPhone ?? 1,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  async function addPhotos(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length) return;
    if (files.length + f.photos.length > 5) return setError("Choose up to 5 photos in total.");
    if (files.some(file => file.size > 3 * 1024 * 1024)) return setError("Each photo must be 3 MB or smaller.");
    setError("");
    setUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const { url } = await api("/uploads", { method: "POST", formData });
        setF(prev => ({ ...prev, photos: [...prev.photos, url] }));
      }
    } catch (err) {
      setError(err.message);
      toast(err.message, "error");
    } finally {
      setUploading(false);
    }
  }

  const hasAmount = ["FLAT", "PERCENT"].includes(f.discountType);
  const preview = {
    id: "preview",
    title: f.title || "Your offer name",
    imageUrl: f.photos[0] || business?.coverUrl || business?.logoUrl,
    discountType: f.discountType,
    discountValue: Number(f.discountValue) || 0,
    expiresAt: endOfDay(f.expiresAt || today),
    claimCount: initial?.claimCount || 0,
    merchant: business,
    category: initial?.category || { name: business?.catName || "Category", icon: business?.catIcon },
    city: { name: business?.cityName || initial?.city?.name },
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || uploading) return;
    if (!f.photos.length) return setError("Add at least one photo.");
    setError("");
    setBusy(true);
    try {
      const body = {
        ...f, imageUrl: f.photos[0],
        discountValue: hasAmount ? Number(f.discountValue) : 0,
        startsAt: initial && day(initial.startsAt) === f.startsAt ? initial.startsAt : f.startsAt + "T00:00:00+05:30",
        expiresAt: initial && day(initial.expiresAt) === f.expiresAt ? initial.expiresAt : endOfDay(f.expiresAt),
      };
      const j = initial
        ? await api(`/offers/${initial.id}`, { method: "PATCH", body })
        : await api("/offers", { method: "POST", body });
      toast(initial ? "Offer updated and sent for review." : "Offer submitted for admin review 🎉");
      onSaved?.(j.offer);
    } catch (e2) {
      setError(e2.message);
      toast(e2.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="card space-y-4 p-5">
        <Field label="Offer photos" hint="The first photo appears on the card. Up to 5 JPG, PNG or WebP photos, 3 MB each.">
          <div className="flex flex-wrap items-center gap-2">
            {f.photos.map((url, index) => (
              <div key={url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={index ? "Photo " + (index + 1) : "Cover photo"} className="h-20 w-24 rounded-xl object-cover" />
                <button type="button" disabled={uploading || busy} aria-label={"Remove photo " + (index + 1)}
                  onClick={() => set("photos", f.photos.filter((_, i) => index !== i))}
                  className="absolute right-1 top-1 h-7 w-7 rounded-full bg-surface text-ink">×</button>
              </div>
            ))}
            {f.photos.length < 5 && (
              <button type="button" className="btn-outline btn-sm" disabled={uploading || busy} onClick={() => photosInput.current?.click()}>
                {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                {uploading ? "Uploading…" : "Add photos"}
              </button>
            )}
            <input hidden multiple ref={photosInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={addPhotos} />
          </div>
        </Field>
        <Field label="Offer name">
          <input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Cheese burst pizza" minLength={2} maxLength={120} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Offer type">
            <select className="input" value={f.discountType} onChange={(e) => set("discountType", e.target.value)}>
              <option value="PERCENT">Percentage off</option>
              <option value="FLAT">Flat ₹ off</option>
              <option value="BOGO">Buy 1 Get 1</option>
              <option value="COMBO">Combo / package</option>
            </select>
          </Field>
          {hasAmount && (
            <Field label={f.discountType === "PERCENT" ? "Percent (1–95)" : "Amount (₹)"}>
              <input className="input" type="number" min={1} max={f.discountType === "PERCENT" ? 95 : 100000} value={f.discountValue} onChange={(e) => set("discountValue", e.target.value)} required />
            </Field>
          )}
        </div>

        <Field label="Valid until">
          <input className="input" type="date" min={today} value={f.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} required />
        </Field>
        <Field label="Extra details (optional)">
          <textarea className="input" rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. Dine-in only, Monday to Friday" maxLength={2000} />
        </Field>
        <details className="space-y-4">
          <summary className="cursor-pointer text-sm font-bold text-primary">More options</summary>
          <Field label="Start date"><input className="input" type="date" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} required /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Maximum claims" hint="0 = unlimited">
              <input className="input" type="number" min={0} max={100000} value={f.maxClaims} onChange={(e) => set("maxClaims", e.target.value)} />
            </Field>
            <Field label="Max claims per phone" hint="Usually 1">
              <input className="input" type="number" min={1} max={10} value={f.maxPerPhone} onChange={(e) => set("maxPerPhone", e.target.value)} />
            </Field>
          </div>
          <Field label="Terms & conditions" hint="One per line">
            <textarea className="input" rows={4} value={f.terms} onChange={(e) => set("terms", e.target.value)} maxLength={2000} />
          </Field>
        </details>

        {initial && ["APPROVED", "PAUSED"].includes(initial.status) && (
          <p className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-[12px] font-bold text-blue-700">
            Heads-up: saving changes sends this live offer back for admin review.
          </p>
        )}
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
        <a href="#offer-preview" className="btn-outline mr-2 w-full sm:w-auto lg:hidden">Preview offer</a>
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy || uploading}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          {initial ? "Save & resubmit for review" : "Submit for review"}
        </button>
      </div>

      <div id="offer-preview" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
        <p className="label">Live preview</p>
        <div inert className="pointer-events-none max-w-[280px]">
          {preview.imageUrl ? <OfferCard offer={preview} /> : (
            <div className="card flex aspect-[4/3] items-center justify-center p-4 text-sm text-muted">Add a photo to preview your offer.</div>
          )}
        </div>
        <div className="card mt-4 p-4 text-[12px] leading-relaxed text-muted">
          <p className="font-extrabold text-ink">What happens next?</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 font-semibold">
            <li>Your offer enters <span className="text-blue-600">Pending review</span>.</li>
            <li>Our team approves it (usually same day).</li>
            <li>It goes live to customers in {business?.cityName || "your city"} as <span className="font-mono text-[11px]">{discountLabel(preview)}</span>.</li>
          </ol>
        </div>
      </div>
    </form>
  );
}
