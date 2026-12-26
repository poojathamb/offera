import { distanceKm } from "./constants.js";
import { nearbyShop } from "./visit-detection.mjs";

const interval = 25000;

export function startVisitMonitor(geo, shops, submit, fail) {
  let watch, timer, current, precise = false, pending = false, lastSent = 0, lastReading = 0;
  let generation = 0;

  function pause() {
    generation++;
    if (watch != null) geo.clearWatch(watch);
    watch = undefined;
    clearInterval(timer);
    current = null;
  }

  function candidates() {
    const now = Date.now();
    for (const [id, shop] of shops) {
      if (now - shop.viewedAt >= 86400000) shops.delete(id);
    }
    return [...shops.values()];
  }

  function start(highAccuracy = false) {
    pause();
    if (document.hidden || !candidates().some(shop => !shop.done)) return;
    precise = highAccuracy;
    const cycle = generation;
    const options = { enableHighAccuracy: precise, maximumAge: 0, timeout: 15000 };
    const onError = error => {
      if (cycle !== generation) return;
      if (error.code === 1) {
        pause();
        fail("Location permission denied. Visit sharing stopped.");
      } else if (error.code !== 3 || Date.now() - lastReading >= 60000) current = null;
    };
    const sample = position => {
      if (cycle === generation && !document.hidden) read(position);
    };
    watch = geo.watchPosition(sample, onError, options);
    // A stationary watch may not emit another reading. Avoid overlapping GPS requests.
    timer = setInterval(() => {
      if (!candidates().some(shop => !shop.done)) return pause();
      if (!pending && Date.now() - (current ? lastSent : lastReading) >= interval) {
        geo.getCurrentPosition(sample, onError, options);
      }
    }, interval);
  }

  async function read({ coords, timestamp }) {
    if (timestamp <= lastReading) return;
    lastReading = timestamp;
    const now = Date.now();
    const point = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp };
    const shopsHere = candidates();
    // Allow for uncertainty and keep a wider exit radius to avoid toggling GPS at the boundary.
    const close = shopsHere.some(shop => {
      if (shop.done) return false;
      const km = distanceKm(point.lat, point.lng, shop.lat, shop.lng);
      return km != null && km * 1000 <= (precise ? 350 : 250) + point.accuracy;
    });
    if (close !== precise) start(close);
    // Completed shops still count when checking for ambiguous matches.
    const shop = nearbyShop(shopsHere, point, now);
    if (!shop || shop.done) {
      current = null;
      return;
    }
    if (current?.id !== shop.id) current = { id: shop.id, token: shop.token };
    if (pending || now - lastSent < interval) return;
    const visit = current;
    pending = true;
    lastSent = now;
    try {
      const result = await submit({ token: visit.token, ...point });
      if (visit !== current) return;
      if (result.complete) {
        shop.done = true;
        start();
      } else if (result.reset) current = null;
      else current.token = result.token;
    } catch {
      if (visit === current) {
        pause();
        fail("Visit sharing stopped. Reopen a shop to try again.");
      }
    } finally {
      pending = false;
    }
  }

  const resume = () => start();
  const wake = () => { if (watch == null) start(); };
  document.addEventListener("visibilitychange", resume);
  start();
  return { wake, stop() {
    document.removeEventListener("visibilitychange", resume);
    pause();
  } };
}
