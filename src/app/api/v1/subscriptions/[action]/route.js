import { db } from "@/db";
import { subscriptions, merchants, offers } from "@/db/schema";
import { and, eq, desc, gte, or } from "@/db/query";
import { handle, ok, readBody, ApiError, requireAuth, getSetting, notify, audit } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { PLAN_DEFAULTS } from "@/lib/constants";

export const runtime = "nodejs";

export const GET = handle(async (req, ctx) => {
  await ensureSeeded();
  const { action } = await ctx.params;
  const plans = await getSetting("plans", PLAN_DEFAULTS);
  const paymentsEnabled = await getSetting("paymentsEnabled", false);

  if (action === "plans") {
    return ok({ plans, paymentsEnabled, razorpayConfigured: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) });
  }
  if (action === "me") {
    const session = requireAuth(await getSession(req), ["MERCHANT"]);
    const m = await getMerchantFor(session);
    const subs = await db.select().from(subscriptions).where(eq(subscriptions.merchantId, m.id)).orderBy(desc(subscriptions.createdAt));
    const now = new Date();
    const active = await db.select({ id: offers.id }).from(offers).where(
      and(eq(offers.merchantId, m.id), gte(offers.expiresAt, now), or(eq(offers.status, "APPROVED"), eq(offers.status, "PENDING_REVIEW")))
    );
    const plan = plans.find((p) => p.code === m.plan) || plans[0];
    return ok({ plans, paymentsEnabled, subscriptions: subs, currentPlan: m.plan, usage: { activeOffers: active.length, limit: plan.offerLimit } });
  }
  throw new ApiError("Not found", 404);
});

export const POST = handle(async (req, ctx) => {
  const { action } = await ctx.params;
  const session = requireAuth(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  const plans = await getSetting("plans", PLAN_DEFAULTS);
  const paymentsEnabled = await getSetting("paymentsEnabled", false);

  if (action === "subscribe") {
    const b = await readBody(req);
    const plan = plans.find((p) => p.code === b.plan);
    if (!plan) throw new ApiError("Select a valid plan.");
    if (plan.code === m.plan) throw new ApiError("You are already on this plan.");

    // Razorpay-ready: when payments are enabled + keys configured, create an order
    // and let the client complete checkout before activation.
    if (paymentsEnabled && plan.price > 0 && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Basic ${auth}` },
        body: JSON.stringify({ amount: plan.price * 100, currency: "INR", receipt: `dl-${m.id}-${Date.now()}`, notes: { merchantId: String(m.id), plan: plan.code } }),
      });
      if (!res.ok) throw new ApiError("Could not start payment. Please try again.", 502);
      const order = await res.json();
      return ok({ checkout: { orderId: order.id, amount: order.amount, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID, plan: plan.code } });
    }

    await activatePlan(m, plan, paymentsEnabled ? "RAZORPAY-PENDING" : "DEMO-ACTIVATION");
    await notify({ audience: "MERCHANT", merchantId: m.id, title: `Plan upgraded to ${plan.name} 🎉`, body: `You can now run up to ${plan.offerLimit} active offers.`, type: "SYSTEM" });
    await audit(session, "SUBSCRIBE_PLAN", "merchant", m.id, { plan: plan.code, price: plan.price });
    return ok({ ok: true, plan: plan.code, activated: true });
  }

  if (action === "cancel") {
    const free = plans.find((p) => p.code === "FREE");
    await activatePlan(m, free, "CANCELLED");
    await audit(session, "CANCEL_PLAN", "merchant", m.id);
    return ok({ ok: true, plan: "FREE" });
  }
  throw new ApiError("Not found", 404);
});

async function activatePlan(m, plan, ref) {
  await db.update(subscriptions).set({ status: "CANCELLED" }).where(and(eq(subscriptions.merchantId, m.id), eq(subscriptions.status, "ACTIVE")));
  if (plan.code !== "FREE") {
    await db.insert(subscriptions).values({
      merchantId: m.id, plan: plan.code, price: plan.price, status: "ACTIVE",
      startedAt: new Date(), expiresAt: new Date(Date.now() + 30 * 86400000), paymentRef: ref,
    });
  }
  await db.update(merchants).set({ plan: plan.code, updatedAt: new Date() }).where(eq(merchants.id, m.id));
}