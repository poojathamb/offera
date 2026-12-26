"use client";
import { PropertyPhotos, uploadPropertyPhotos } from "@/components/property-photos";
import { Localized } from "@/components/localized";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Logo, Field } from "@/components/ui";
import { GuestOnly } from "@/components/guest-only";
import { api, useAuth, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";

export default function MerchantRegisterPage() {
  const router = useRouter(); const { cities, toast } = useApp(); const { refresh, clearAuthCache } = useAuth(); const cats = useFetch("/categories");
  const [f, setF] = useState({ businessName: "", ownerName: "", phone: "", email: "", password: "", categoryId: "", cityId: "", address: "", description: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const [photos, setPhotos] = useState([]);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await api("/auth/merchant-register", { method: "POST", body: { ...f, cityId: Number(f.cityId), categoryId: Number(f.categoryId) } });
    if (photos.length) {
      try {
        const propertyPhotos = await uploadPropertyPhotos(photos);
        await api("/merchants/me", { method: "PATCH", body: { propertyPhotos } });
      } catch {
        toast("Business registered. Please retry property photos in your business profile.", "error");
      }
    }
    clearAuthCache(); await refresh(); router.push("/merchant"); } catch (e2) { setError(e2.message); setBusy(false); } };
  return <GuestOnly><div className="min-h-dvh bg-paper pb-16"><header className="border-b border-line bg-surface"><div className="container-app flex h-16 items-center justify-between"><Logo /><Link href="/merchant/login" className="text-[13px] font-bold text-primary"><Localized text={"Already registered? Sign in"} /></Link></div></header><main className="container-app max-w-3xl pt-8"><h1 className="text-[28px] font-extrabold tracking-tight text-ink">{<Localized text={"Register your business"} />}</h1><p className="mt-1.5 text-[14px] text-muted"><Localized text={"Submit your business for admin verification before publishing offers."} /></p><form onSubmit={submit} className="mt-6 space-y-5"><div className="card space-y-4 p-5"><p className="text-[14px] font-extrabold text-ink">{<Localized text={"Business and owner details"} />}</p><div className="grid gap-4 sm:grid-cols-2"><Field label="Business name"><input className="input" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} required /></Field><Field label="Owner name"><input className="input" value={f.ownerName} onChange={(e) => set("ownerName", e.target.value)} required /></Field><Field label="Business email"><input className="input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} required /></Field><Field label="Mobile number"><input className="input" inputMode="numeric" value={f.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} required /></Field></div><Field label="Description"><textarea className="input" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={600} /></Field></div><div className="card space-y-4 p-5"><p className="text-[14px] font-extrabold text-ink">{<Localized text={"Business location"} />}</p><div className="grid gap-4 sm:grid-cols-2"><Field label="Category"><select className="input" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)} required><option value=""><Localized text={"Select category…"} /></option>{(cats.data?.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="City"><select className="input" value={f.cityId} onChange={(e) => set("cityId", e.target.value)} required><option value=""><Localized text={"Select city…"} /></option>{cities.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></div><Field label="Full address"><input className="input" value={f.address} onChange={(e) => set("address", e.target.value)} required /></Field><PropertyPhotos photos={photos} onChange={setPhotos} busy={busy} /></div><div className="card space-y-4 p-5"><Field label="Password" hint="At least 8 characters"><input className="input" type="password" value={f.password} onChange={(e) => set("password", e.target.value)} minLength={8} required /></Field><p className="text-[12px] font-semibold text-muted"><Localized text={"Your account remains pending until an administrator verifies the business."} /></p></div>{error && <p className="rounded-2xl bg-rose-50 px-4 py-3 text-[13px] font-bold text-rose-600">{error}</p>}<button className="btn-primary h-12 w-full sm:w-auto sm:px-10" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}{" "}<Localized text={" Submit registration"} /></button></form></main></div></GuestOnly>;
}
