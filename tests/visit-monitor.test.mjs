import test from "node:test";
import assert from "node:assert/strict";
import { startVisitMonitor } from "../src/lib/visit-monitor.mjs";
import { advanceVisit } from "../src/lib/visit-detection.mjs";

function setup(t) {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 1700000000000 });
  globalThis.document = new EventTarget();
  const shop = { id: 1, lat: 16.7, lng: 74.24, viewedAt: Date.now(), token: "view" };
  const point = (latitude = shop.lat, accuracy = 10) => ({
    coords: { latitude, longitude: shop.lng, accuracy }, timestamp: Date.now(),
  });
  const geo = {
    watchPosition(fn, error, options) {
      this.emit = fn;
      this.precise = options.enableHighAccuracy;
      return 0;
    },
    clearWatch() { this.emit = null; },
    getCurrentPosition(fn) { fn(point()); },
  };
  const requests = [];
  const monitor = startVisitMonitor(geo, new Map([[1, shop]]), body => {
    requests.push(body);
    const token = advanceVisit(body.token, Date.now());
    return { token, complete: token.complete };
  }, assert.fail);
  t.after(() => { monitor.stop(); delete globalThis.document; });
  return { geo, point, requests, shop };
}

test("a stationary five-minute visit completes and releases GPS", async t => {
  const { geo, point, requests, shop } = setup(t);
  geo.emit(point());
  await Promise.resolve();
  for (let i = 0; i < 12; i++) {
    t.mock.timers.tick(25000);
    await Promise.resolve();
  }
  assert.equal(requests.length, 13);
  assert.equal(shop.done, true);
  assert.equal(geo.emit, null);
});

test("GPS adapts to distance and ignores hidden or inaccurate readings", t => {
  const { geo, point, requests } = setup(t);
  geo.emit(point(17));
  assert.equal(geo.precise, false);
  t.mock.timers.tick(1000);
  geo.emit(point(16.7, 70));
  assert.equal(geo.precise, true);
  const stale = geo.emit;
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(geo.emit, null);
  t.mock.timers.tick(30000);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  stale(point());
  assert.equal(requests.length, 0);
  geo.emit(point());
  assert.equal(requests.length, 1);
});
