// Firebase Cloud Messaging dispatch module.
// Push is modular by design: when FCM_SERVER_KEY is present, notifications are
// forwarded to FCM; otherwise the in-app notification centre is the channel.
// Client-side token registration goes through /api/v1/notifications (POST token).

export async function dispatchPush(notificationRows) {
  const key = process.env.FCM_SERVER_KEY;
  if (!key) return { sent: 0, skipped: true };
  // Legacy FCM HTTP API shape; swap for firebase-admin in production deployment.
  let sent = 0;
  for (const n of notificationRows) {
    try {
      await fetch("https://fcm.googleapis.com/fcm/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `key=${key}` },
        body: JSON.stringify({
          topic: n.audience === "MERCHANT" ? `merchant-${n.merchantId}` : `city-${n.cityId || "all"}`,
          notification: { title: n.title, body: n.body },
          data: { type: n.type },
        }),
      });
      sent++;
    } catch {
      /* never block the main flow on push */
    }
  }
  return { sent };
}