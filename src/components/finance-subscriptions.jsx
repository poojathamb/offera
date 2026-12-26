"use client";
import { useFetch } from "@/lib/client";
import { DashHead, Busy } from "@/components/dash";
import { fmtDate } from "@/lib/constants";
export function FinanceSubscriptions() {
  const { data, loading, error } = useFetch("/admin/subscriptions");
  return <div><DashHead title="Subscription history" sub="Read-only billing records" />
    {loading && !data ? <Busy /> : error ? <p role="alert">{error.message}</p> :
      <div className="space-y-2">{data?.subscriptions.map(s => <article key={s.id} className="card p-4">
        <p className="font-bold">Merchant {s.merchantId} · {s.plan} · {s.status}</p>
        <p>₹{s.price} · {fmtDate(s.startedAt)} – {fmtDate(s.expiresAt)}</p><p>{s.paymentRef || "—"}</p>
      </article>)}</div>}
  </div>;
}
