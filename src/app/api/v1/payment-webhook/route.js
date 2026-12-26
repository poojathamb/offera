import { signatureMatches, settlePayment } from "@/lib/payments";
export const runtime = "nodejs";
export async function POST(req) {
  if (Number(req.headers.get("content-length") || 0) > 1000000) return new Response(null, { status: 413 });
  const body = await req.text();
  if (Buffer.byteLength(body) > 1000000 || !signatureMatches(body, req.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET))
    return new Response(null, { status: 403 });
  try {
    const event = JSON.parse(body);
    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity;
      await settlePayment(payment?.order_id, payment?.id);
    }
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 500 }); }
}
