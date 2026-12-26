"use client";

import Link from "next/link";
import { Bell, BellRing } from "lucide-react";
import { useState } from "react";
import { api, useAuth, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";

export function FollowStore({ id, initial }) {
  const { user, loading } = useAuth();
  const { t } = useApp();
  if (loading || (user && user.role !== "CUSTOMER")) return null;
  if (!user) return <Link className="btn-outline mt-4 min-h-11" href={"/login?returnTo=/business/" + id}><Bell size={16} />{t("Follow store")}</Link>;
  return <FollowButton id={id} initial={initial} />;
}

function FollowButton({ id, initial, onChange }) {
  const { t, toast } = useApp();
  const [changed, setChanged] = useState(null);
  const [busy, setBusy] = useState(false);
  const following = changed ?? initial;
  async function toggle() {
    setBusy(true);
    try {
      const result = await api("/follows", { method: "PUT", body: { merchantId: id, following: !following } });
      setChanged(result.following);
      toast(t(result.following ? "New offers will appear in your notifications." : "Store unfollowed."));
      window.dispatchEvent(new Event("store-follow-changed"));
      onChange?.();
    } catch (err) { toast(err.message, "error"); }
    finally { setBusy(false); }
  }
  return <button type="button" className={"min-h-11 btn-sm " + (onChange ? "btn-outline" : "mt-4 w-full sm:w-auto " + (following ? "btn-outline" : "btn-primary"))}
    disabled={busy} onClick={toggle} aria-pressed={following}>
    {following ? <BellRing size={16}/> : <Bell size={16}/>}
    {t(following ? "Unfollow store" : "Follow store")}
  </button>;
}

export function FollowSettings() {
  const { t, toast } = useApp();
  const { data, reload, error } = useFetch("/follows");
  const [busy, setBusy] = useState(false);
  async function toggleDevice() {
    setBusy(true);
    try {
      if (!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator)) {
        return toast(t("Push isn't supported on this device."), "info");
      }
      const enabled = !data.enabled;
      if (enabled && await Notification.requestPermission() !== "granted") {
        return toast(t("Push permission not granted — in-app alerts still work."), "info");
      }
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active) throw Error();
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription && enabled) subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: data.publicKey,
      });
      if (subscription) {
        await api("/store-device", { method: "PUT", body: { enabled, subscription: subscription.toJSON() } });
        if (!enabled) await subscription.unsubscribe();
      } else if (!enabled) await api("/store-device", { method: "DELETE" });
      await reload();
    } catch { toast(t("Could not update device alerts."), "error"); }
    finally { setBusy(false); }
  }
  return <section className="card p-5">
    <h2 className="text-sm font-bold">{t("Followed stores")}</h2>
    <p className="mt-1 text-xs text-muted">{t("New offers will appear in your notifications.")}</p>
    {error && <button className="btn-outline mt-3" onClick={reload}>{t("Retry")}</button>}
    {data?.stores.map(s => <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3" key={s.id}>
      {s.businessName ? <Link className="min-w-0 break-words text-sm font-semibold" href={"/business/" + s.id}>{s.businessName}</Link> : t("Store unavailable.")}
      <FollowButton initial id={s.id} onChange={reload}/>
    </div>)}
    {data?.publicKey && <button type="button" disabled={busy} className="btn-outline btn-sm mt-4 min-h-11" onClick={toggleDevice}>
      {t(data.enabled ? "Disable store push alerts" : "Enable store push alerts")}
    </button>}
  </section>;
}
