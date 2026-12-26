"use client";
import { Localized } from "@/components/localized";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api, useAuth } from "@/lib/client";
import { startVisitMonitor } from "@/lib/visit-monitor.mjs";
import { useApp } from "./store";

const Sharing = createContext(null);

export function VisitProvider({ children }) {
  const [owner, setOwner] = useState(null);
  const shops = useRef(new Map());
  const monitorRef = useRef(null);
  return (
    <Sharing.Provider value={{ owner, setOwner, shops, monitorRef }}>
      {owner && <Monitor owner={owner} stop={setOwner} shops={shops} monitorRef={monitorRef} />}
      {children}
    </Sharing.Provider>
  );
}

function Monitor({ owner, stop, shops, monitorRef }) {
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
    monitorRef.current = startVisitMonitor(
      navigator.geolocation, shops.current,
      body => api("/visits", { method: "POST", body }),
      message => { stop(null); toast(message, "info"); }
    );
    return () => {
      monitorRef.current.stop();
      monitorRef.current = null;
    };
  }, [allowed, loading, shops, monitorRef, stop, toast]);
  return null;
}

export function VisitControls({ shop, visit }) {
  const { owner, setOwner, shops, monitorRef } = useContext(Sharing);
  const { toast } = useApp();
  useEffect(() => {
    if (owner && owner === visit?.uid && shop && (!shops.current.has(shop.id) ||
        visit.viewedAt - shops.current.get(shop.id).viewedAt >= 86400000)) {
      shops.current.set(shop.id, { id: shop.id, lat: shop.lat, lng: shop.lng, ...visit });
      monitorRef.current?.wake();
    }
  }, [owner, shops, monitorRef, shop, visit]);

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
