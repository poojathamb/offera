"use client";
import { Localized } from "@/components/localized";
import { useState } from "react";
import { Check, Crown, Loader2, Sparkles } from "lucide-react";
import { api, API_BASE, useFetch, useAuth } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, TableShell, Busy } from "@/components/dash";
import { ConfirmModal } from "@/components/ui";
import { fmtDate } from "@/lib/constants";

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load checkout."));
    document.head.appendChild(script);
  });
}
export default function SubscriptionPage() {
  const { toast, t } = useApp();
  const { merchant, refresh } = useAuth();
  const { data, loading, reload } = useFetch("/subscriptions/me");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const subscribe = async () => {
    setBusy(true);
    try {
      const j = await api("/subscriptions/subscribe", { method: "POST", body: { plan: target.code } });
      if (j.checkout) {
        await loadCheckout();
        const checkout = new window.Razorpay({
          key: j.checkout.keyId, order_id: j.checkout.orderId, amount: j.checkout.amount, currency: "INR",
          name: "OfferA", description: target.name,
          handler: async response => {
            try {
              await api("/subscriptions/verify", { method: "POST", body: {
                orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature
              } });
              toast("Payment verified. Your plan is active.");
              await refresh(); reload();
            } catch (e) { toast(e.message, "error"); }
          }
        });
        checkout.open();
      } else {
        toast(`Welcome to ${target.name}! Your new limits are live 🎉`);
        await refresh();
        reload();
      }
      setTarget(null);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const usage = data?.usage;
  return (
    <div>
      <DashHead title="Subscription" sub="Simple monthly plans that grow with your business" />

      {usage && (
        <div className="card mb-5 p-4">
          <div className="flex justify-between text-[12.5px] font-extrabold">
            <span className="text-ink">{<Localized text={"Active offer usage"} />}</span>
            <span className="text-primary">{usage.activeOffers} / {usage.limit}</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-primary-soft">
            <div className="h-full rounded-full bg-gradient-to-r from-action to-action-deep transition-all duration-700" style={{ width: `${Math.min(100, (usage.activeOffers / usage.limit) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[11.5px] font-semibold text-muted"><Localized text={"Counts live + pending-review offers that haven't expired."} /></p>
        </div>
      )}

      {loading && !data ? <Busy /> : (
        <>
          {!data.paymentsEnabled && (
            <p className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[12.5px] font-bold text-sky-700"><Localized text={"Payments are not activated yet (Razorpay-ready). Plan changes apply instantly in this pilot — you'll never be charged."} /></p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.plans.map((p) => {
              const current = merchant?.plan === p.code;
              const highlight = p.code === "GROWTH";
              return (
                <div key={p.code} className={`card relative flex flex-col p-5 ${highlight ? "border-primary/40 ring-2 ring-primary/15" : ""}`}>
                  {highlight && (
                    <span className="absolute -top-2.5 left-4 inline-flex items-center gap-1 rounded-full bg-action px-2.5 py-0.5 text-[10px] font-extrabold text-white"><Sparkles size={10} />{<Localized text={"POPULAR"} />}</span>
                  )}
                  <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
                    {p.code === "PREMIUM" && <Crown size={14} className="text-bluex" />} {p.name}
                  </p>
                  <p className="mt-2 text-[28px] font-extrabold tracking-tight text-ink">
                    ₹{p.price}<span className="text-[12px] font-bold text-muted"><Localized text={"/month"} /></span>
                  </p>
                  <ul className="mt-3 flex-1 space-y-2">
                    {p.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 text-[12px] font-semibold text-muted">
                        <Check size={13} className="mt-0.5 shrink-0 text-mint" /> {perk}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => setTarget(p)}
                    disabled={current || busy}
                    className={`${current ? "btn-outline" : highlight ? "btn-primary" : "btn-outline"} btn-sm mt-4 w-full`}
                  >
                    {current ? t("Current plan") : p.price === 0 ? t("Switch to Free") : t("Upgrade to {plan}").replace("{plan}", p.name)}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-7">
            <h2 className="section-title mb-3">{t('Billing history')}</h2>
            {data.subscriptions?.length ? (
              <TableShell headers={["Plan", "Price", "Status", "Started", "Expires", "Reference"]}>
                {data.subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td className="table-td font-extrabold">{s.plan}</td>
                    <td className="table-td">₹{s.price}<Localized text={"/mo"} /></td>
                    <td className="table-td">
                      <span className={`pill ${s.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}>{s.status}</span>
                    </td>
                    <td className="table-td text-muted">{fmtDate(s.startedAt)}</td>
                    <td className="table-td text-muted">{fmtDate(s.expiresAt)}</td>
                    <td className="table-td font-mono text-[11px] text-muted">
                      {/^pay_[a-zA-Z0-9]+$/.test(s.paymentRef || "") ?
                        <a className="text-primary underline" href={API_BASE + "/api/v1/subscriptions/receipt?paymentRef=" + encodeURIComponent(s.paymentRef)} target="_blank" rel="noopener noreferrer">Receipt</a> : s.paymentRef || "—"}
                    </td>
                  </tr>
                ))}
              </TableShell>
            ) : (
              <p className="card p-6 text-center text-[13px] font-semibold text-muted">{t("No subscriptions yet — you're on the Free plan.")}</p>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        open={!!target}
        onClose={() => setTarget(null)}
        onConfirm={subscribe}
        busy={busy}
        title={t("Switch to {plan}?").replace("{plan}", target?.name || "")}
        body={target?.price > 0
          ? t("₹{price}/month · up to {limit} active offers").replace("{price}", target.price).replace("{limit}", target.offerLimit) + ". " + t("In this pilot the change is instant and free; Razorpay checkout activates when payments go live.")
          : t("You'll move to the Free plan with 1 active offer. Existing offers beyond the limit stay paused-safe but you can't add new ones.")}
        confirmLabel={busy ? "Activating…" : "Confirm switch"}
      />
    </div>
  );
}
