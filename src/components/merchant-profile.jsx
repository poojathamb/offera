"use client";
import { PropertyPhotos, uploadPropertyPhotos } from "@/components/property-photos";
import { Localized } from "@/components/localized";

import { useState } from "react";
import { Save, Loader2 } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";
import { Field } from "@/components/ui";
import { MapPicker } from "@/components/map";
import { ImageUpload } from "@/components/offer-form";

export default function MerchantProfileForm({ merchant: m, admin = false, onSaved }) {
  const { toast, t } = useApp();
  const cats = useFetch("/categories");
  const areas = useFetch(`/areas?cityId=${m.cityId}`);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(() => ({
    businessName: m.businessName, description: m.description || "", address: m.address,
    ownerName: m.ownerName || "", email: m.email || "", phone: m.phone || "",
    categoryId: m.categoryId, areaId: m.areaId || "", logoUrl: m.logoUrl || "", coverUrl: m.coverUrl || "",
    propertyPhotos: m.propertyPhotos || [], lat: m.lat, lng: m.lng,
  }));
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, propertyPhotos: await uploadPropertyPhotos(f.propertyPhotos), areaId: f.areaId || null };
      if (admin) body.action = "editProfile";
      await api(admin ? `/admin/merchants/${m.id}` : "/merchants/me", { method: "PATCH", body });
      toast("Business profile updated.");
      onSaved?.();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-5 lg:grid-cols-2">
      <div className="card space-y-4 p-5">
        <Field label="Business name"><input className="input" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} required /></Field>
        <Field label="Owner name"><input className="input" required value={f.ownerName} onChange={e => set("ownerName", e.target.value)} /></Field>
        <Field label="Business phone"><input type="tel" className="input" required value={f.phone} onChange={e => set("phone", e.target.value)} /></Field>
        <Field label="Business email (optional)" hint="Public contact details only. Sign-in details stay the same.">
          <input type="email" className="input" value={f.email} onChange={e => set("email", e.target.value)} />
        </Field>
        <Field label="Description"><textarea className="input" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={600} /></Field>
        <Field label="Address"><input className="input" value={f.address} onChange={(e) => set("address", e.target.value)} required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category">
            <select className="input" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              {(cats.data?.categories || []).map((c) => <option key={c.id} value={c.id}><Localized text={c.name} /></option>)}
            </select>
          </Field>
          <Field label={`Area (${m.cityName})`}>
            <select className="input" value={f.areaId} onChange={(e) => set("areaId", e.target.value)}>
              <option value=""><Localized text={"Select area…"} /></option>
              {(areas.data?.areas || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </div>
        <ImageUpload label="Logo (optional)" value={f.logoUrl} onChange={(v) => set("logoUrl", v)} />
        <PropertyPhotos photos={f.propertyPhotos} onChange={photos => set("propertyPhotos", photos)} busy={busy} />
        <ImageUpload label="Cover image" value={f.coverUrl} onChange={(v) => set("coverUrl", v)} />
      </div>
      <div className="space-y-4">
        <div className="card p-5">
          <p className="label"><Localized text={"Map location — tap to place your pin"} /></p>
          <MapPicker value={{ lat: f.lat, lng: f.lng }} onChange={(v) => { set("lat", v.lat); set("lng", v.lng); }} center={{ lat: m.lat, lng: m.lng }} className="h-72" />
          <p className="mt-2 text-[11.5px] font-semibold text-muted"><Localized text={"Pin: "} />{" "}{Number(f.lat).toFixed(5)}, {Number(f.lng).toFixed(5)}{" "}<Localized text={" · customers use this for Navigate."} /></p>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{" "}<Localized text={" Save profile"} /></button>
      </div>
    </form>
  );
}
