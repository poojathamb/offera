"use client";
import Link from "next/link";
import { Tags, CheckCircle2, Clock, Ticket, Flame, Eye, ArrowRight, Crown } from "lucide-react";
import { useFetch, useAuth } from "@/lib/client";
import { DashHead, ChartCard, TrendChart, Busy } from "@/components/dash";
import { StatCard, StatusPill } from "@/components/ui";
import { fmtDateTime } from "@/lib/constants";

export default function MerchantOverview() {
  const { user, merchant } = useAuth();
  const me = useFetch("/merchants/me");
  const cl = useFetch("/claims?limit=5");
  const an = useFetch("/analytics/merchant");
  const s = me.data?.stats;
  const counts = cl.data?.counts;

  return (
    <div>
      <DashHead title={`Namaskar, ${user?.name?.split(" ")[0] || "Merchant"} 🙏`} sub={merchant?.businessName}>
        <Link href="/merchant/offers/new" className="btn-primary btn-sm">+ Create offer</Link>
      </DashHead>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Tags} label="Total offers" value={s?.totalOffers ?? "…"} />
        <StatCard icon={CheckCircle2} label="Active" value={s?.activeOffers ?? "…"} tone="mint" />
        <StatCard icon={Clock} label="Pending review" value={s?.pendingOffers ?? "…"} tone="blue" />
        <StatCard icon={Ticket} label="Total claims" value={counts?.ALL ?? "…"} />
        <StatCard icon={Flame} label="Pending claims" value={counts?.PENDING ?? "…"} tone="blue" />
        <StatCard icon={CheckCircle2} label="Redeemed" value={counts?.REDEEMED ?? "…"} tone="mint" />
      </div>

      <p className="mt-4 text-sm text-muted">
        Estimated visits today (IST) · <strong className="text-ink">{an.data?.totals?.estimatedVisitsToday ?? "…"}</strong>
        <span className="ml-2">Based on optional location sharing, counted once per customer.</span>
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ChartCard title="Claims — last 14 days" sub="Claims received vs redeemed in store">
          {an.data ? (
            <TrendChart data={an.data.series} series={[{ key: "value", name: "Claims", color: "#2458D3" }, { key: "redeemed", name: "Redeemed", color: "#20A477" }]} />
          ) : <Busy />}
        </ChartCard>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-action to-action-deep p-5 text-white">
            <Crown size={90} className="absolute -right-4 -top-4 opacity-10" />
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-white/70">Current plan</p>
            <p className="mt-1 text-[24px] font-extrabold">{merchant?.plan || "FREE"}</p>
            <p className="mt-1 text-[12px] font-semibold text-white/80">Upgrade for more active offers, featured placement and advanced analytics.</p>
            <Link href="/merchant/subscription" className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-4 text-[12px] font-extrabold text-primary">
              Manage plan <ArrowRight size={12} />
            </Link>
          </div>
          <div className="card p-4">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink"><Eye size={14} className="text-primary" /> Offer views</p>
            <p className="mt-1 text-[26px] font-extrabold text-ink">{an.data?.totals?.views ?? "…"}</p>
            <p className="text-[11.5px] font-semibold text-muted">across all your offers</p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted">
        Estimated visits today (IST) · <strong className="text-ink">{an.data?.totals?.estimatedVisitsToday ?? "…"}</strong>
        <span className="ml-2">Based on optional location sharing, counted once per customer.</span>
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Top offers" sub="By customer claims" action={<Link href="/merchant/offers" className="text-[12px] font-extrabold text-primary">Manage →</Link>}>
          {an.data ? (
            <div className="space-y-2.5">
              {an.data.topOffers.length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-muted">No offers yet — create your first one!</p>}
              {an.data.topOffers.map((o, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[11px] font-extrabold text-primary">{i + 1}</span>
                  <p className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ink">{o.title}</p>
                  <span className="text-[11.5px] font-extrabold text-muted">{o.claims} claims · {o.views} views</span>
                </div>
              ))}
            </div>
          ) : <Busy />}
        </ChartCard>
        <ChartCard title="Recent claims" sub="Confirm redemptions in Customer Claims" action={<Link href="/merchant/claims" className="text-[12px] font-extrabold text-primary">Open claims →</Link>}>
          {cl.data ? (
            <div className="space-y-2.5">
              {cl.data.claims.length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-muted">No claims yet. Share your offers to get started!</p>}
              {cl.data.claims.map((c) => (
                <div key={c.id} className="flex items-center gap-3">
                  <span className="font-mono text-[11px] font-extrabold text-primary">{c.claimId}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-bold text-ink">{c.customerName}</p>
                    <p className="truncate text-[10.5px] font-semibold text-muted">{c.offerTitle} · {fmtDateTime(c.claimedAt)}</p>
                  </div>
                  <StatusPill status={c.status} kind="claim" />
                </div>
              ))}
            </div>
          ) : <Busy />}
        </ChartCard>
      </div>
    </div>
  );
}
