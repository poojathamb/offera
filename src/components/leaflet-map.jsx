"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const PATHS = {
  Hotel: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 18h20"/><path d="M12 4v6"/>',
  UtensilsCrossed: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  ShoppingBag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  Shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  Smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  Sparkles: '<path d="M12 3l1.9 5.8 5.8 1.9-5.8 1.9L12 18.4l-1.9-5.8-5.8-1.9 5.8-1.9Z"/><path d="M19 3v4"/><path d="M17 5h4"/>',
  Dumbbell: '<path d="M6.5 6.5 17.5 17.5"/><path d="M21 21l-1-1"/><path d="M3 3l1 1"/><path d="M18 22l4-4"/><path d="M2 6l4-4"/><path d="M3 10l7-7"/><path d="M14 21l7-7"/>',
  HeartPulse: '<path d="M19 14c1.5-1.5 3-3.2 3-5.2A5.2 5.2 0 0 0 16.8 3.6c-1.9 0-3.6 1-4.8 2.6-1.2-1.6-2.9-2.6-4.8-2.6A5.2 5.2 0 0 0 2 8.8c0 2 1.5 3.7 3 5.2l7 7Z"/>',
  GraduationCap: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  Car: '<path d="M5 17H3v-4l2-5h11l3 5h2v4h-2"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>',
  Clapperboard: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  Plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2Z"/>',
  Tag: '<path d="M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0l8.6-8.6a1 1 0 0 0 0-1.4Z"/><circle cx="7" cy="7" r="1"/>',
};

export function pinIcon(name, active = false) {
  const p = PATHS[name] || PATHS.Tag;
  return L.divIcon({
    className: "dl-pin-wrap",
    html: `<div class="dl-pin ${active ? "active" : ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

export default function LeafletMap({
  center, zoom = 13, points = [], selectedId = null, onSelect,
  userLoc = null, pickMode = false, pickValue = null, onPick, className = "",
}) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef(new Map());
  const userMarker = useRef(null);
  const pickMarker = useRef(null);
  const lastCenter = useRef("");
  const onSelectRef = useRef(onSelect);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onPickRef.current = onPick;
  }, [onSelect, onPick]);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, scrollWheelZoom: true, tap: true });
    m.setView([center?.lat || 16.705, center?.lng || 74.2433], zoom);
    const mapApiKey = process.env.NEXT_PUBLIC_MAP_API_KEY?.trim();
    const tileUrl = mapApiKey
      ? `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?api_key=${encodeURIComponent(mapApiKey)}`
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    const attribution = mapApiKey
      ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
    L.tileLayer(tileUrl, {
      attribution,
      maxZoom: 19,
    }).addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    if (pickMode) {
      m.on("click", (e) => onPickRef.current?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
    }
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      markers.current.clear();
      userMarker.current = null;
      pickMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // recenter when city changes
  useEffect(() => {
    if (!map.current || !center) return;
    const key = `${center.lat},${center.lng}`;
    if (key !== lastCenter.current) {
      lastCenter.current = key;
      map.current.setView([center.lat, center.lng], zoom, { animate: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.lat, center?.lng]);

  // markers
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set();
    points.forEach((p) => {
      seen.add(p.id);
      const active = p.id === selectedId;
      let mk = markers.current.get(p.id);
      if (!mk) {
        mk = L.marker([p.lat, p.lng], { icon: pinIcon(p.icon, active), riseOnHover: true });
        mk.on("click", () => onSelectRef.current?.(p.id));
        mk.addTo(m);
        markers.current.set(p.id, mk);
      } else {
        mk.setLatLng([p.lat, p.lng]);
        mk.setIcon(pinIcon(p.icon, active));
      }
      mk.setZIndexOffset(active ? 1000 : 0);
    });
    for (const [id, mk] of markers.current) {
      if (!seen.has(id)) {
        mk.remove();
        markers.current.delete(id);
      }
    }
  }, [points, selectedId]);

  // pan to selection
  useEffect(() => {
    const m = map.current;
    if (!m || selectedId == null) return;
    const p = points.find((x) => x.id === selectedId);
    if (p) m.panTo([p.lat, p.lng], { animate: true, duration: 0.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // user location dot
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (userMarker.current) {
      userMarker.current.remove();
      userMarker.current = null;
    }
    if (userLoc) {
      const grp = L.layerGroup([
        L.circle([userLoc.lat, userLoc.lng], { radius: 350, color: "#2458D3", weight: 1, opacity: 0.25, fillColor: "#2458D3", fillOpacity: 0.07 }),
        L.marker([userLoc.lat, userLoc.lng], { icon: L.divIcon({ className: "dl-pin-wrap", html: '<div class="dl-userdot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }),
      ]).addTo(m);
      userMarker.current = grp;
      m.setView([userLoc.lat, userLoc.lng], Math.max(m.getZoom(), 14), { animate: true });
    }
  }, [userLoc]);

  // pick-mode marker
  useEffect(() => {
    const m = map.current;
    if (!m || !pickMode) return;
    if (pickMarker.current) pickMarker.current.remove();
    if (pickValue) {
      pickMarker.current = L.marker([pickValue.lat, pickValue.lng], { icon: pinIcon("Tag", true), interactive: false }).addTo(m);
    }
  }, [pickValue, pickMode]);

  return <div ref={el} className={`h-full w-full ${className}`} />;
}
