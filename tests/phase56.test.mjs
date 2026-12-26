import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { adminAllowed, adminResource, onboarding, disputeTransition, validDisputeReason } from "../src/lib/operations.mjs";
import { indiaClock, parseSchedule, inSchedule, nextScheduledAt } from "../src/lib/offer-schedule.mjs";
import { paymentReceipt, escapeHtml } from "../src/lib/receipt.mjs";
import { signatureMatches } from "../src/lib/payment-signature.mjs";

test("legacy admins retain access and scoped roles deny privilege escalation", () => {
  assert.equal(adminAllowed(undefined, "settings"), true);
  assert.equal(adminAllowed("SUPPORT", "disputes"), true);
  assert.equal(adminAllowed("SUPPORT", "users"), false);
  assert.equal(adminAllowed("FINANCE", "settings"), false);
  assert.equal(adminAllowed("MODERATOR", "offers"), true);
  assert.equal(adminAllowed("__proto__", "users"), false);
  assert.equal(adminResource("/api/v1/admin/users/12", "PATCH"), "users");
  assert.equal(adminResource("/api/v1/categories", "POST"), "settings");
  assert.equal(adminResource("/api/v1/analytics/admin"), "analytics");
});
test("onboarding derives progress without modifying records", () => {
  const m = { businessName: "Shop", address: "Road", categoryId: 1, description: "Store", lat: 0, lng: 0, status: "APPROVED" };
  assert.deepEqual(onboarding(m, 1).map(s => s.done), [true, false, true, true, true]);
  assert.equal(onboarding(null).filter(s => s.done).length, 0);
});
test("disputes only move forward and accept known reasons", () => {
  assert.equal(disputeTransition("OPEN", "IN_REVIEW"), true);
  assert.equal(disputeTransition("OPEN", "RESOLVED"), false);
  assert.equal(disputeTransition("RESOLVED", "OPEN"), false);
  assert.equal(validDisputeReason("CLAIM_REJECTED"), true);
  assert.equal(validDisputeReason("anything"), false);
});
test("weekly schedules use IST and exclusive end times", () => {
  const time = new Date("2026-12-21T04:30:00Z");
  assert.deepEqual(indiaClock(time), { day: 1, minute: 600 });
  assert.equal(inSchedule({}, time), true);
  assert.equal(inSchedule({ weekdays: [1], dailyStartMinute: 600, dailyEndMinute: 660 }, time), true);
  assert.equal(inSchedule({ weekdays: [2] }, time), false);
  assert.equal(inSchedule({ dailyStartMinute: 540, dailyEndMinute: 600 }, time), false);
  assert.equal(parseSchedule({ weekdays: [7] }), null);
  assert.equal(parseSchedule({ dailyStartMinute: 600, dailyEndMinute: 500 }), null);
  assert.equal(parseSchedule({ dailyStartMinute: 600 }), null);
  assert.deepEqual(parseSchedule({ weekdays: [1, 1] }).weekdays, [1]);
  const offer = { startsAt: "2026-12-21T00:00:00Z", expiresAt: "2026-12-24T00:00:00Z", weekdays: [2], dailyStartMinute: 600, dailyEndMinute: 660 };
  assert.equal(nextScheduledAt(offer, time).toISOString(), "2026-12-22T04:30:00.000Z");
  assert.equal(nextScheduledAt({ ...offer, expiresAt: time }, time), null);
});
test("payment signatures reject tampering and malformed input", () => {
  const signature = createHmac("sha256", "secret").update("order|pay").digest("hex");
  assert.equal(signatureMatches("order|pay", signature, "secret"), true);
  assert.equal(signatureMatches("other|pay", signature, "secret"), false);
  assert.equal(signatureMatches("order|pay", "bad", "secret"), false);
  assert.equal(signatureMatches("order|pay", signature, ""), false);
});

test("payment receipts escape merchant-supplied text", () => {
  assert.equal(escapeHtml("<script>"), "&lt;script&gt;");
  const html = paymentReceipt({ _id: "order_1", paymentId: "pay_1", paidAt: "2026-12-21", plan: "GROWTH", amount: 12345 }, { businessName: "<script>" });
  assert.ok(html.includes("123.45"));
  assert.ok(!html.includes("<script>"));
});
