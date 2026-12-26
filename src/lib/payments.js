export { signatureMatches } from "./payment-signature.mjs";
import { withMongoTransaction, getMongoDb } from "@/db/query";
import { ApiError } from "@/lib/http";

export function paymentConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET);
}
export async function gateway(path, options = {}) {
  const auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    ...options, headers: { "Content-Type": "application/json", Authorization: "Basic " + auth },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new ApiError("Payment provider unavailable. Please try again.", 502);
  return response.json();
}
export async function settlePayment(orderId, paymentId, merchantId = null) {
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId || "") || !/^pay_[a-zA-Z0-9]+$/.test(paymentId || ""))
    throw new ApiError("Invalid payment reference.");
  const raw = await getMongoDb();
  const order = await raw.collection("payment_orders").findOne({ _id: orderId });
  if (!order || (merchantId !== null && order.merchantId !== merchantId)) throw new ApiError("Order not found.", 404);
  const payment = await gateway("payments/" + paymentId);
  if (payment.order_id !== orderId || payment.status !== "captured" || payment.amount !== order.amount || payment.currency !== "INR")
    throw new ApiError("Payment has not been captured for this order.", 409);
  return withMongoTransaction(async (db, session) => {
    const opts = { session };
    const current = await db.collection("payment_orders").findOne({ _id: orderId }, opts);
    if (current.status === "PAID") return { alreadyPaid: true };
    if (current.status !== "CREATED") throw new ApiError("Order cannot be activated.", 409);
    const now = new Date();
    await db.collection("payment_orders").updateOne({ _id: orderId, status: "CREATED" }, {
      $set: { status: "PAID", paymentId, paidAt: now }
    }, opts);
    await db.collection("subscriptions").updateMany({ merchantId: order.merchantId, status: "ACTIVE" }, { $set: { status: "CANCELLED" } }, opts);
    const counter = await db.collection("__counters").findOneAndUpdate({ _id: "subscriptions" }, { $inc: { value: 1 } },
      { ...opts, upsert: true, returnDocument: "after" });
    await db.collection("subscriptions").insertOne({ id: counter.value, merchantId: order.merchantId, plan: order.plan,
      price: order.amount / 100, status: "ACTIVE", startedAt: now, createdAt: now,
      expiresAt: new Date(now.getTime() + 30 * 86400000), paymentRef: paymentId }, opts);
    const result = await db.collection("merchants").updateOne({ id: order.merchantId }, { $set: { plan: order.plan, updatedAt: now } }, opts);
    if (!result.matchedCount) throw new ApiError("Merchant unavailable.", 404);
    return { alreadyPaid: false };
  });
}
