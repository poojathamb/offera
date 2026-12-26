export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function paymentReceipt(order, merchant) {
  const e = escapeHtml;
  const date = new Date(order.paidAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>OfferA payment receipt</title></head><body>' +
    '<main><h1>OfferA payment receipt</h1><p>Payment reference: ' + e(order.paymentId) + '</p>' +
    '<p>Business: ' + e(merchant.businessName) + '</p><p>Date: ' + e(date) + '</p>' +
    '<p>Plan: ' + e(order.plan) + '</p><p>Amount paid: ₹' + e((order.amount / 100).toFixed(2)) + '</p>' +
    '<p>Order: ' + e(order._id) + '</p></main></body></html>';
}
