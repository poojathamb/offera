"use client";
import { Localized } from "@/components/localized";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api, useAuth } from "@/lib/client";
import { nearbyShop } from "@/lib/visit-detection.mjs";
import { useApp } from "./store";

const Sharing = createContext(null);

export function VisitProvider({ children }) {
  const [owner, setOwner] = useState(null);
  const shops = useRef(new Map());
  return (
    <Sharing.Provider value={{ owner, setOwner, shops }}>
      {owner && <Monitor owner={owner} stop={setOwner} shops={shops} />}
      {children}
    </Sharing.Provider>
  );
}

function Monitor({ owner, stop, shops }) {
  const { user, loading } = useAuth();
  const { toast } = useApp();
  const pathname = usePathname();
  const allowed = !/^\/(merchant|admin|login|register)(\/|$)/.test(pathname) &&
    (loading || (user?.role === "CUSTOMER" && user.uid === owner));

  useEffect(() => {
    if (!allowed) {
      stop(null);
      return;
    }
    if (loading) return;
    const geo = navigator.geolocation;
    let watch, timer, cycle = 0, generation = 0, current, pending = false, sent = 0;
    function reset() {
      current = null;
      generation++;
    }
    function pause() {
      cycle++;
      reset();
      if (watch != null) geo.clearWatch(watch);
      watch = undefined;
      clearInterval(timer);
    }
    function fail(message) {
      pause();
      stop(null);
      toast(message, "info");
    }
    function resume() {
      pause();
      if (document.hidden) return;
      const activeCycle = cycle;
      let lastReading = 0;
      const onError = error => {
        if (activeCycle !== cycle) return;
        // A stationary watch can time out while fresh one-shot readings still arrive.
        if (error.code === 3 && Date.now() - lastReading < 60000) return;
        reset();
        if (error.code === 1) fail("Location permission denied. Visit sharing stopped.");
      };
      async function sample({ coords, timestamp }) {
        if (activeCycle !== cycle || document.hidden || watch == null || timestamp <= lastReading) return;
        lastReading = timestamp;
        const now = Date.now();
        const point = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp };
        const candidates = [...shops.current.values()].filter(s => now - s.viewedAt < 86400000);
        const shop = nearbyShop(candidates, point, now);
        if (!shop || shop.done) return reset();
        if (current?.id !== shop.id) {
          reset();
          current = { id: shop.id, token: shop.token };
        }
        if (pending || now - sent < 15000) return;
        const version = generation;
        pending = true;
        sent = now;
        try {
          const result = await api("/visits", { method: "POST", body: { token: current.token, ...point } });
          if (generation !== version) return;
          if (result.complete) {
            shop.done = true;
            reset();
          } else if (result.reset) reset();
          else current.token = result.token;
        } catch {
          if (generation === version) fail("Visit sharing stopped. Reopen a shop to try again.");
        } finally {
          pending = false;
        }
      }
      const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 };
      watch = geo.watchPosition(sample, onError, options);
      // Stationary devices may not emit a movement event for several minutes.
      timer = setInterval(() => {
        if (Date.now() - lastReading >= 20000) geo.getCurrentPosition(sample, onError, options);
      }, 20000);
    }
    document.addEventListener("visibilitychange", resume);
    resume();
    return () => {
      document.removeEventListener("visibilitychange", resume);
      pause();
    };
  }, [allowed, loading, shops, stop, toast]);
  return null;
}

export function VisitControls({ shop, visit }) {
  const { owner, setOwner, shops } = useContext(Sharing);
  const { toast } = useApp();
  useEffect(() => {
    if (owner && owner === visit?.uid && shop && (!shops.current.has(shop.id) ||
        visit.viewedAt - shops.current.get(shop.id).viewedAt >= 86400000)) {
      shops.current.set(shop.id, { id: shop.id, lat: shop.lat, lng: shop.lng, ...visit });
    }
  }, [owner, shops, shop, visit]);

  if (owner) return (
    <div className="flex items-center justify-center gap-4 bg-surface px-4 py-2 text-sm text-ink"><Localized text={"Visit sharing is on"} /><button className="font-bold text-primary underline" onClick={() => setOwner(null)}><Localized text={"Stop sharing"} /></button>
    </div>
  );
  if (!shop || !visit) return null;
  function start() {
    if (!navigator.geolocation) return toast("Location unavailable on this device.", "info");
    shops.current.clear();
    setOwner(visit.uid);
  }
  return (
    <details className="container-app py-3 text-sm text-muted">
      <summary className="cursor-pointer font-bold text-primary"><Localized text={"Optional visit sharing"} /></summary>
      <p className="my-3 max-w-xl"><Localized text={"While OfferA is visible, we check your location for this shop and shops you open next. Nearby readings go to OfferA. After five minutes we save your account ID, shop and times. Sellers see counts only. Stop anytime or reload to end sharing."} /></p>
      <button className="btn-outline btn-sm" onClick={start}><Localized text={"Start visit sharing"} /></button>
    </details>
  );
}
